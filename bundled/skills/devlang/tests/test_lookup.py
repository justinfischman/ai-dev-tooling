"""Behavior checks for on-demand XSD interpretation."""

import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
import xml.etree.ElementTree as ET

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from describe_devlang import describe_devlang

ROOT = Path(__file__).resolve().parents[1]
SCHEMA = ROOT / "tests/schema.xsd"
SCRIPT = ROOT / "scripts/describe_devlang.py"


class LookupTests(unittest.IsolatedAsyncioTestCase):
    async def test_requested_names_only_and_deduplicated(self) -> None:
        result = await describe_devlang(["infra", "naming-format", "infra"], ["cloud"], SCHEMA)
        self.assertEqual([tag.name for tag in result.tags], ["infra", "naming-format"])
        self.assertEqual([prop.name for prop in result.properties], ["cloud"])
        self.assertEqual(result.tags[0].definitions[0].role, "topic")
        self.assertEqual(result.tags[1].definitions[0].content, "text only")
        self.assertTrue(result.properties[0].definitions[0].optional)
        self.assertIn("Cloud platform", result.properties[0].definitions[0].meaning)

    async def test_relationship_reference_and_example_definitions(self) -> None:
        result = await describe_devlang(["ref", "example"], ["with", "id"], SCHEMA)
        self.assertTrue(all(tag.known for tag in result.tags))
        self.assertEqual(result.tags[0].definitions[0].content, "empty")
        self.assertEqual(result.tags[0].definitions[0].role, "detail")
        self.assertEqual(result.tags[1].definitions[0].content, "text only")
        self.assertIn("relationship", result.properties[0].definitions[0].meaning)
        labels = result.properties[1].definitions
        self.assertEqual({item.optional for item in labels}, {True, False})
        self.assertEqual({item.content for item in labels}, {"xs:NCName"})
        self.assertTrue(any("Target label" in item.meaning for item in labels))

    async def test_file_preserves_both_roles(self) -> None:
        result = await describe_devlang(["file"], [], SCHEMA)
        self.assertEqual({item.role for item in result.tags[0].definitions}, {"topic", "detail"})
        self.assertEqual(len({item.meaning for item in result.tags[0].definitions}), 2)

    async def test_custom_tag_and_property_are_distinct(self) -> None:
        result = await describe_devlang(["custom-label"], ["custom-property"], SCHEMA)
        self.assertFalse(result.tags[0].known)
        self.assertIn("rejects", result.tags[0].note)
        self.assertIn("allowed", result.properties[0].note)

    async def test_reads_current_schema_without_hardcoded_definitions(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            schema = Path(directory) / "schema.xsd"
            content = SCHEMA.read_text()
            schema.write_text(content.replace('name="infra"', 'name="hosting"').replace("Infrastructure setup.", "First definition."))
            first = await describe_devlang(["hosting", "infra"], [], schema)
            self.assertEqual(first.tags[0].definitions[0].meaning, "First definition.")
            self.assertFalse(first.tags[1].known)
            schema.write_text(schema.read_text().replace("First definition.", "Updated definition."))
            second = await describe_devlang(["hosting"], [], schema)
            self.assertEqual(second.tags[0].definitions[0].meaning, "Updated definition.")

    async def test_invalid_schema_reports_failure(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            schema = Path(directory) / "schema.xsd"
            for content in ("<broken", "<not-schema/>", '<xs:schema xmlns:xs="http://www.w3.org/2001/XMLSchema"/>'):
                schema.write_text(content)
                with self.assertRaises((ValueError, ET.ParseError)):
                    await describe_devlang(["infra"], [], schema)


class CommandTests(unittest.TestCase):
    def test_cli_batch(self) -> None:
        process = subprocess.run([sys.executable, str(SCRIPT), "--schema", str(SCHEMA), "--tags", "infra", "naming-format", "--properties", "cloud"], capture_output=True, text=True, check=True)
        payload = json.loads(process.stdout)
        self.assertEqual([item["name"] for item in payload["tags"]], ["infra", "naming-format"])
        self.assertEqual(process.stderr, "")

    def test_missing_schema_json_error(self) -> None:
        process = subprocess.run([sys.executable, str(SCRIPT), "--schema", "/nonexistent/devlang.xsd", "--tags", "infra"], capture_output=True, text=True)
        self.assertEqual(process.returncode, 1)
        self.assertEqual(process.stdout, "")
        self.assertIn("error", json.loads(process.stderr))


if __name__ == "__main__":
    unittest.main()
