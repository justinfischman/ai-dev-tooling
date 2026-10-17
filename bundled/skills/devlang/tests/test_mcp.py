"""Real stdio MCP checks. Run with the pinned SDK installed; no implicit download."""

import os
from pathlib import Path
import sys
import tempfile
import unittest

from mcp import Client, StdioServerParameters

ROOT = Path(__file__).resolve().parents[1]


class MCPTests(unittest.IsolatedAsyncioTestCase):
    async def test_stdio_lookup_errors_and_live_annotations(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            schema = Path(directory) / "schema.xsd"
            schema.write_text((ROOT / "tests/schema.xsd").read_text())
            parameters = StdioServerParameters(
                command=sys.executable,
                args=[str(ROOT / "scripts/devlang_mcp.py")],
                env={**os.environ, "DEVLANG_SCHEMA_PATH": str(schema)},
            )
            async with Client(parameters) as client:
                tools = (await client.list_tools()).tools
                self.assertEqual([tool.name for tool in tools], ["describe_devlang"])
                self.assertTrue(tools[0].annotations.read_only_hint)
                self.assertFalse(tools[0].annotations.destructive_hint)
                response = await client.call_tool("describe_devlang", {
                    "tags": ["infra", "naming-format", "file", "infra", "unknown"],
                    "properties": ["cloud", "custom"],
                })
                self.assertFalse(response.is_error)
                payload = response.structured_content
                self.assertIsNotNone(payload)
                assert payload is not None
                self.assertEqual([tag["name"] for tag in payload["tags"]], ["infra", "naming-format", "file", "unknown"])
                self.assertEqual({item["role"] for item in payload["tags"][2]["definitions"]}, {"topic", "detail"})
                self.assertFalse(payload["tags"][3]["known"])
                self.assertTrue(payload["properties"][0]["known"])
                self.assertIn("allowed", payload["properties"][1]["note"])
                schema.write_text(schema.read_text().replace("Infrastructure setup.", "Changed live annotation."))
                live = await client.call_tool("describe_devlang", {"tags": ["infra"]})
                assert live.structured_content is not None
                self.assertEqual(live.structured_content["tags"][0]["definitions"][0]["meaning"], "Changed live annotation.")
                for arguments in ({}, {"tags": ["infra"], "schema": str(Path(directory) / "missing.xsd")}, {"tags": "infra"}):
                    failure = await client.call_tool("describe_devlang", arguments)
                    self.assertTrue(failure.is_error)
                schema.write_text("<broken")
                failure = await client.call_tool("describe_devlang", {"tags": ["infra"]})
                self.assertTrue(failure.is_error)


if __name__ == "__main__":
    unittest.main()
