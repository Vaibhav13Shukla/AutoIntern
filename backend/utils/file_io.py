"""
File I/O utilities for AutoIntern.
Handles reading and writing markdown, JSON, and text files.
"""

from __future__ import annotations

import json
import os
from typing import Optional
from config import WORKSPACE_DIR


def save_markdown(content: str, filename: str, subdir: str = "", base_dir=None) -> str:
    """
    Save markdown content to workspace.

    Args:
        content: Markdown text to save
        filename: File name (e.g., "report.md")
        subdir: Optional subdirectory within workspace (e.g., "tailored_resumes")

    Returns:
        Full path to saved file
    """
    effective_dir = str(base_dir) if base_dir else str(WORKSPACE_DIR)
    if subdir:
        directory = os.path.join(effective_dir, subdir)
    else:
        directory = effective_dir

    os.makedirs(directory, exist_ok=True)
    filepath = os.path.join(directory, filename)

    with open(filepath, "w", encoding="utf-8") as f:
        f.write(content)

    print("[FileIO] Saved: {}".format(filepath))
    return filepath


def read_markdown(filename: str, subdir: str = "", base_dir=None) -> Optional[str]:
    """
    Read markdown content from workspace.

    Args:
        filename: File name to read
        subdir: Optional subdirectory within workspace

    Returns:
        File content as string, or None if not found
    """
    effective_dir = str(base_dir) if base_dir else str(WORKSPACE_DIR)
    if subdir:
        filepath = os.path.join(effective_dir, subdir, filename)
    else:
        filepath = os.path.join(effective_dir, filename)

    if not os.path.exists(filepath):
        print("[FileIO] File not found: {}".format(filepath))
        return None

    with open(filepath, "r", encoding="utf-8") as f:
        content = f.read()

    return content


def save_json(data: dict, filename: str, subdir: str = "", base_dir=None) -> str:
    """
    Save JSON data to workspace.

    Args:
        data: Dict to save
        filename: File name (e.g., "data.json")
        subdir: Optional subdirectory

    Returns:
        Full path to saved file
    """
    effective_dir = str(base_dir) if base_dir else str(WORKSPACE_DIR)
    if subdir:
        directory = os.path.join(effective_dir, subdir)
    else:
        directory = effective_dir

    os.makedirs(directory, exist_ok=True)
    filepath = os.path.join(directory, filename)

    with open(filepath, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2)

    print("[FileIO] Saved JSON: {}".format(filepath))
    return filepath


def read_json(filename: str, subdir: str = "", base_dir=None) -> Optional[dict]:
    """
    Read JSON data from workspace.

    Args:
        filename: File name to read
        subdir: Optional subdirectory

    Returns:
        Dict or None if not found/invalid
    """
    effective_dir = str(base_dir) if base_dir else str(WORKSPACE_DIR)
    if subdir:
        filepath = os.path.join(effective_dir, subdir, filename)
    else:
        filepath = os.path.join(effective_dir, filename)

    if not os.path.exists(filepath):
        return None

    try:
        with open(filepath, "r", encoding="utf-8") as f:
            return json.load(f)
    except (json.JSONDecodeError, IOError) as e:
        print("[FileIO] Failed to read JSON {}: {}".format(filepath, str(e)))
        return None


def append_to_file(content: str, filename: str, subdir: str = "", base_dir=None) -> str:
    """
    Append content to an existing file (or create it).

    Args:
        content: Text to append
        filename: File name
        subdir: Optional subdirectory

    Returns:
        Full path to file
    """
    effective_dir = str(base_dir) if base_dir else str(WORKSPACE_DIR)
    if subdir:
        directory = os.path.join(effective_dir, subdir)
    else:
        directory = effective_dir

    os.makedirs(directory, exist_ok=True)
    filepath = os.path.join(directory, filename)

    with open(filepath, "a", encoding="utf-8") as f:
        f.write(content)

    return filepath


def list_workspace_files(base_dir=None) -> list:
    """
    List all files in workspace directory.

    Returns:
        List of relative file paths
    """
    files = []
    workspace = str(base_dir) if base_dir else str(WORKSPACE_DIR)

    for root, dirs, filenames in os.walk(workspace):
        for fname in filenames:
            full_path = os.path.join(root, fname)
            rel_path = os.path.relpath(full_path, workspace)
            files.append(rel_path)

    return sorted(files)
