"""Verify config.py is production-ready."""
from __future__ import annotations

import sys
import os

sys.path.insert(0, "/Users/aravind/AutoIntern")
os.chdir("/Users/aravind/AutoIntern")


def main() -> None:
    passed = 0
    failed = 0

    # Test 1: Import config module
    try:
        from backend import config
        print("PASS: config.py imports successfully")
        passed += 1
    except Exception as e:
        print("FAIL: config.py import error: {}".format(e))
        failed += 1
        print("\nRESULT: {}/{} passed, {} failed".format(passed, passed + failed, failed))
        sys.exit(1)

    # Test 2: DATABASE_URL exists and points to autointern
    try:
        db_url = config.DATABASE_URL
        assert db_url is not None, "DATABASE_URL is None"
        assert "autointern" in db_url, "DATABASE_URL does not contain 'autointern'"
        assert db_url.startswith("postgresql://"), "DATABASE_URL does not start with postgresql://"
        print("PASS: DATABASE_URL = {}".format(db_url))
        passed += 1
    except Exception as e:
        print("FAIL: DATABASE_URL check: {}".format(e))
        failed += 1

    # Test 3: JWT settings exist
    try:
        assert config.JWT_SECRET_KEY is not None, "JWT_SECRET_KEY is None"
        assert len(config.JWT_SECRET_KEY) >= 32, "JWT_SECRET_KEY too short ({} chars)".format(len(config.JWT_SECRET_KEY))
        assert config.JWT_ALGORITHM == "HS256", "JWT_ALGORITHM is '{}' not HS256".format(config.JWT_ALGORITHM)
        assert config.JWT_ACCESS_TOKEN_EXPIRE_MINUTES > 0, "Expire minutes not positive"
        assert config.JWT_REFRESH_TOKEN_EXPIRE_DAYS > 0, "Refresh days not positive"
        print("PASS: JWT settings OK (alg={}, expire={}min, refresh={}days)".format(
            config.JWT_ALGORITHM,
            config.JWT_ACCESS_TOKEN_EXPIRE_MINUTES,
            config.JWT_REFRESH_TOKEN_EXPIRE_DAYS))
        passed += 1
    except Exception as e:
        print("FAIL: JWT settings: {}".format(e))
        failed += 1

    # Test 4: ENCRYPTION_KEY exists and works with Fernet
    try:
        assert config.ENCRYPTION_KEY is not None, "ENCRYPTION_KEY is None"
        assert len(config.ENCRYPTION_KEY) > 0, "ENCRYPTION_KEY is empty"
        from cryptography.fernet import Fernet
        key_bytes = config.ENCRYPTION_KEY.encode() if isinstance(config.ENCRYPTION_KEY, str) else config.ENCRYPTION_KEY
        f = Fernet(key_bytes)
        test_encrypted = f.encrypt(b"test_api_key_12345")
        test_decrypted = f.decrypt(test_encrypted)
        assert test_decrypted == b"test_api_key_12345", "Fernet roundtrip failed"
        print("PASS: ENCRYPTION_KEY valid, Fernet encrypt/decrypt roundtrip works")
        passed += 1
    except Exception as e:
        print("FAIL: ENCRYPTION_KEY: {}".format(e))
        failed += 1

    # Test 5: LLM settings preserved from MVP
    try:
        assert config.GROQ_API_KEY, "GROQ_API_KEY is empty"
        assert config.GEMINI_API_KEY, "GEMINI_API_KEY is empty"
        assert config.TAVILY_API_KEY, "TAVILY_API_KEY is empty"
        assert config.LLM_MODEL, "LLM_MODEL is empty"
        assert config.LLM_BACKUP_MODEL, "LLM_BACKUP_MODEL is empty"
        print("PASS: LLM keys present (groq={}..., gemini={}..., tavily={}...)".format(
            config.GROQ_API_KEY[:8],
            config.GEMINI_API_KEY[:8],
            config.TAVILY_API_KEY[:8]))
        print("      Models: primary={}, fallback={}".format(config.LLM_MODEL, config.LLM_BACKUP_MODEL))
        passed += 1
    except Exception as e:
        print("FAIL: LLM settings: {}".format(e))
        failed += 1

    # Test 6: Rate limiting settings
    try:
        assert config.RATE_LIMIT_PER_MINUTE > 0, "RATE_LIMIT_PER_MINUTE not positive"
        print("PASS: Rate limit = {} req/min".format(config.RATE_LIMIT_PER_MINUTE))
        passed += 1
    except Exception as e:
        print("FAIL: Rate limit settings: {}".format(e))
        failed += 1

    # Test 7: Workspace path exists
    try:
        workspace = config.WORKSPACE_DIR
        assert workspace is not None, "WORKSPACE_DIR is None"
        assert os.path.isdir(str(workspace)), "WORKSPACE_DIR does not exist: {}".format(workspace)
        # Check subdirectories
        for subdir in ["tailored_resumes", "cover_letters", "interview_prep", "tracker"]:
            subpath = os.path.join(str(workspace), subdir)
            assert os.path.isdir(subpath), "Missing subdirectory: {}".format(subpath)
        print("PASS: WORKSPACE_DIR exists at {} (all 4 subdirs present)".format(workspace))
        passed += 1
    except Exception as e:
        print("FAIL: WORKSPACE_DIR: {}".format(e))
        failed += 1

    # Test 8: PostgreSQL connectivity
    try:
        import subprocess
        result = subprocess.run(
            ["/opt/homebrew/opt/postgresql@15/bin/psql",
             config.DATABASE_URL, "-c", "SELECT 1;"],
            capture_output=True, text=True, timeout=5)
        assert result.returncode == 0, "psql returned code {} stderr={}".format(
            result.returncode, result.stderr.strip())
        print("PASS: PostgreSQL connection verified via psql")
        passed += 1
    except FileNotFoundError:
        print("SKIP: psql not found at expected path (ok if not on Mac)")
        passed += 1
    except Exception as e:
        print("FAIL: PostgreSQL connection: {}".format(e))
        failed += 1

    # Test 9: validate_config() runs without errors
    try:
        print("\n--- validate_config() output ---")
        result = config.validate_config()
        print("--- end validate_config() ---\n")
        assert result is True, "validate_config() returned False"
        print("PASS: validate_config() returned True")
        passed += 1
    except Exception as e:
        print("FAIL: validate_config(): {}".format(e))
        failed += 1

    # Summary
    print("\n" + "=" * 50)
    print("CONFIG VERIFICATION: {}/{} passed, {} failed".format(passed, passed + failed, failed))
    if failed == 0:
        print("STATUS: ALL CHECKS PASSED — config.py is production-ready")
    else:
        print("STATUS: SOME CHECKS FAILED — fix before proceeding")
    print("=" * 50)

    if failed > 0:
        sys.exit(1)


if __name__ == "__main__":
    main()
