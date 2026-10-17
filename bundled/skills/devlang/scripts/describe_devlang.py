"""Describe requested Devlang labels from current local XSD annotations."""

import argparse
import asyncio
from dataclasses import asdict, dataclass
import json
import os
from pathlib import Path
from collections.abc import Sequence
import sys
import xml.etree.ElementTree as ET

XS = "{http://www.w3.org/2001/XMLSchema}"
def default_schema() -> Path:
    """Resolve the configured schema or the user's local Devlang schema."""
    return Path(os.environ.get("DEVLANG_SCHEMA_PATH", str(Path.home() / ".devlang/schema/devlang.xsd"))).expanduser()



@dataclass(frozen=True)
class Definition:
    """One schema declaration and its interpretation."""

    meaning: str
    role: str
    content: str
    optional: bool | None = None


@dataclass(frozen=True)
class Label:
    """A requested label with all applicable declarations."""

    name: str
    known: bool
    definitions: tuple[Definition, ...]
    note: str = ""


@dataclass(frozen=True)
class LookupResult:
    """Definitions limited to the caller's requested tags and properties."""

    tags: tuple[Label, ...]
    properties: tuple[Label, ...]


def _documentation(node: ET.Element) -> str:
    return " ".join(
        " ".join(item.itertext()).strip()
        for item in node.findall(f"{XS}annotation/{XS}documentation")
    )


def _local(name: str) -> str:
    return name.rsplit(":", 1)[-1]


class _Schema:
    def __init__(self, root: ET.Element) -> None:
        if root.tag != f"{XS}schema":
            raise ValueError("Expected an XML Schema document")
        self.root = root
        self.types = self._named("complexType")
        self.groups = self._named("group")
        self.attribute_groups = self._named("attributeGroup")
        self.tags: dict[str, list[Definition]] = {}
        self.properties: dict[str, list[Definition]] = {}
        self.custom_properties = False
        roots = root.findall(f"{XS}element")
        if not roots:
            raise ValueError("Schema has no root element declarations")
        for element in roots:
            self._element(element, 1, frozenset())
        if not self.tags:
            raise ValueError("Schema has no usable tag declarations")

    def _named(self, kind: str) -> dict[str, ET.Element]:
        return {node.attrib["name"]: node for node in self.root.findall(f"{XS}{kind}")
                if "name" in node.attrib}

    def _type(self, element: ET.Element) -> ET.Element:
        inline = element.find(f"{XS}complexType")
        if inline is not None:
            return inline
        name = _local(element.get("type", ""))
        if name in self.types:
            return self.types[name]
        if name == "string":
            return ET.Element(f"{XS}complexType")
        raise ValueError(f"Unresolved element type: {name or '(missing)'}")

    def _expand(self, node: ET.Element, seen: frozenset[str]) -> list[ET.Element]:
        expanded: list[ET.Element] = []
        for child in node:
            if child.tag == f"{XS}annotation":
                continue
            if child.tag == f"{XS}element":
                expanded.append(child)
                continue
            kind = child.tag.removeprefix(XS)
            ref = _local(child.get("ref", ""))
            if kind in ("group", "attributeGroup") and ref:
                key = f"{kind}:{ref}"
                if key in seen:
                    raise ValueError(f"Cyclic schema reference: {ref}")
                declarations = self.groups if kind == "group" else self.attribute_groups
                target = declarations.get(ref)
                if target is None:
                    raise ValueError(f"Unresolved schema reference: {ref}")
                expanded.extend(self._expand(target, seen | {key}))
            elif kind in ("extension", "restriction") and _local(child.get("base", "")) in self.types:
                base = _local(child.attrib["base"])
                key = f"type:{base}"
                if key in seen:
                    raise ValueError(f"Cyclic schema type: {base}")
                expanded.extend(self._expand(self.types[base], seen | {key}))
                expanded.extend(self._expand(child, seen))
            else:
                expanded.append(child)
                expanded.extend(self._expand(child, seen))
        return expanded

    def _element(self, element: ET.Element, depth: int, seen: frozenset[str]) -> None:
        name = element.get("name")
        if not name:
            raise ValueError("Unnamed or referenced element declarations are unsupported")
        kind = self._type(element)
        type_name = _local(element.get("type", ""))
        key = f"element:{name}:{type_name}"
        if key in seen:
            raise ValueError(f"Recursive tag structure: {name}")
        members = self._expand(kind, frozenset())
        children = [node for node in members if node.tag == f"{XS}element"]
        text = kind.get("mixed") == "true" or kind.find(f"{XS}simpleContent") is not None or type_name == "string"
        role = "root" if depth == 1 else "topic" if depth == 2 else "detail"
        content = "text and child tags" if text and children else "text only" if text else "child tags" if children else "empty"
        definition = Definition(_documentation(element), role, content)
        self._add(self.tags, name, definition)
        for node in members:
            if node.tag == f"{XS}anyAttribute":
                self.custom_properties = True
            elif node.tag == f"{XS}attribute":
                attribute = node.get("name")
                if attribute:
                    self._add(self.properties, attribute, Definition(
                        _documentation(node), "property", node.get("type", "xs:string"),
                        node.get("use", "optional") != "required"))
        for child in children:
            self._element(child, depth + 1, seen | {key})

    @staticmethod
    def _add(index: dict[str, list[Definition]], name: str, definition: Definition) -> None:
        values = index.setdefault(name, [])
        if definition not in values:
            values.append(definition)


def _read_schema(path: Path) -> _Schema:
    content = path.read_bytes()
    if b"<!DOCTYPE" in content.upper() or b"<!ENTITY" in content.upper():
        raise ValueError("DTD and entity declarations are not supported")
    return _Schema(ET.fromstring(content))


async def describe_devlang(
    tags: Sequence[str], properties: Sequence[str], schema: Path | None = None,
) -> LookupResult:
    """Look up requested labels without loading unrelated definitions into context.

    Args:
        tags: Tag names to describe, in request order.
        properties: Property names to describe, in request order.
        schema: Local XSD source to read on this call.

    Returns:
        Requested names with current schema definitions or custom-label guidance.

    Raises:
        OSError: If the schema cannot be read.
        ET.ParseError: If the XML is malformed.
        ValueError: If the schema structure is unsupported or unusable.
    """
    index = await asyncio.to_thread(_read_schema, schema if schema is not None else default_schema())
    tag_labels = tuple(Label(name, name in index.tags, tuple(index.tags.get(name, [])),
                            "" if name in index.tags else
                            'Custom label; editor validation rejects it. Use <detail name="..."> inside a topic.')
                       for name in dict.fromkeys(tags))
    property_labels = tuple(Label(name, name in index.properties, tuple(index.properties.get(name, [])),
                                 "" if name in index.properties else
                                 "Custom descriptive property allowed." if index.custom_properties else
                                 "Unknown property; schema does not allow custom properties.")
                            for name in dict.fromkeys(properties))
    return LookupResult(tag_labels, property_labels)


def main() -> int:
    """Run a batched lookup and print JSON.

    Returns:
        Zero for success or one for a schema read or interpretation error.
    """
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--schema", type=Path, default=None)
    parser.add_argument("--tags", nargs="+", default=[])
    parser.add_argument("--properties", nargs="+", default=[])
    arguments = parser.parse_args()
    if not arguments.tags and not arguments.properties:
        parser.error("provide --tags and/or --properties")
    try:
        result = asyncio.run(describe_devlang(arguments.tags, arguments.properties, arguments.schema))
    except (OSError, ET.ParseError, ValueError) as error:
        print(json.dumps({"error": str(error)}), file=sys.stderr)
        return 1
    print(json.dumps(asdict(result), separators=(",", ":")))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
