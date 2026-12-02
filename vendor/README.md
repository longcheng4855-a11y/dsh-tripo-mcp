# Bundled Blender MCP runtime

This directory lets the panel work without downloading uv or the Blender add-on
on first use.

| File | Origin | License |
| --- | --- | --- |
| `uv.exe`, `uvx.exe` | [astral-sh/uv](https://github.com/astral-sh/uv) 0.12.13, `x86_64-pc-windows-msvc` | Apache-2.0 OR MIT (`UV-LICENSE-APACHE`, `UV-LICENSE-MIT`) |
| `blender_mcp.py` | [ahujasid/mcp-for-blender](https://github.com/ahujasid/mcp-for-blender) 2.4.1 Blender add-on | GPL-3.0-or-later (SPDX header in the file; see `COPYING-GPL-3.0.txt`) |
| `COPYING-GPL-3.0.txt` | GNU GPL 3.0 text | GPL-3.0 |

The Blender add-on is a single file used by Blender 3.0+ (including 4.5–5.x).
It is installed by copying it into the selected Blender profile's
`scripts/addons` directory.

`uv.exe` and `uvx.exe` are Windows x64 binaries. Other platforms fall back to
a uv/uvx executable found on PATH, or to the panel's download flow. The upstream
MCP server Python package (`mcp-for-blender`) is still resolved by `uvx` when
the MCP server starts; only the Blender add-on and the uv launcher are bundled.
