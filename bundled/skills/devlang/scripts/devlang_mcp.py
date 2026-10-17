# /// script
# requires-python = ">=3.10"
# dependencies = ["mcp==2.3.0"]
# ///
"""Read-only, targeted Devlang definitions over MCP stdio."""

from pathlib import Path
import xml.etree.ElementTree as ET

from mcp.server import MCPServer
from mcp.server.mcpserver.exceptions import ToolError
from mcp.types import ToolAnnotations

from describe_devlang import LookupResult, describe_devlang as lookup

server = MCPServer("devlang")


@server.tool(
    description="Describe only requested Devlang tags and properties from current local XSD annotations.",
    annotations=ToolAnnotations(read_only_hint=True, destructive_hint=False, idempotent_hint=True, open_world_hint=False),
    structured_output=True,
)
async def describe_devlang(
    tags: list[str] | None = None,
    properties: list[str] | None = None,
    schema: str | None = None,
) -> LookupResult:
    """Return requested definitions; schema optionally overrides DEVLANG_SCHEMA_PATH.

    Args:
        tags: Tag names to describe in one batch.
        properties: Property names to describe in one batch.
        schema: Optional local XSD path; defaults to ~/.devlang/schema/devlang.xsd.

    Returns:
        Only requested definitions and custom-label guidance.

    Raises:
        ToolError: If labels are missing or the local schema cannot be read or interpreted.
    """
    if not tags and not properties:
        raise ToolError("Provide tags and/or properties")
    try:
        return await lookup(tags or [], properties or [], Path(schema).expanduser() if schema is not None else None)
    except (OSError, ET.ParseError, ValueError) as error:
        raise ToolError(f"Cannot interpret Devlang schema: {error}") from error


if __name__ == "__main__":
    server.run(transport="stdio")
