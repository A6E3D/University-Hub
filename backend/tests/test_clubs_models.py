"""Unit tests (UT-A1-A3, docs/qa-plan.md §5.3) for the club request model.

They call the Pydantic model directly: no HTTP, no database, no async. They live
apart from test_clubs_api.py because that file marks every test as asyncio,
which makes pytest warn on plain functions. Owner: Muhammad Abeed Hassan.
"""

import pytest
from pydantic import ValidationError

from backend.api_types.clubs import ClubRequestCreate


def _request(**over) -> dict:
    """A valid ClubRequestCreate payload; each unit test breaks one field."""
    base = {"name": "Robotics", "description": "Build robots", "category": "Technology",
            "executives": [{"email": "fran@usask.ca", "title": "Treasurer"}]}
    base.update(over)
    return base


def _error_fields(exc: ValidationError) -> set[str]:
    # First element of each error's loc is the top-level field name; that is
    # what the frontend uses to highlight the input, so assert on it.
    return {str(err["loc"][0]) for err in exc.errors()}


def test_ut_a1_request_needs_at_least_one_executive():
    with pytest.raises(ValidationError) as exc:
        ClubRequestCreate(**_request(executives=[]))
    assert _error_fields(exc.value) == {"executives"}


def test_ut_a2_blank_name_rejected_after_trimming():
    # "   " is stripped to "" before min_length=3 runs, so spaces can't fake a name.
    for name in ("", "   "):
        with pytest.raises(ValidationError) as exc:
            ClubRequestCreate(**_request(name=name))
        assert _error_fields(exc.value) == {"name"}
    # Boundary: exactly 3 characters (after trimming) is the shortest valid name.
    assert ClubRequestCreate(**_request(name="  Ski  ")).name == "Ski"


def test_ut_a3_executive_list_boundary_20_ok_21_rejected():
    def execs(n: int) -> list[dict]:
        return [{"email": f"exec{i}@usask.ca", "title": ""} for i in range(n)]

    # Boundary value analysis: the maximum (20) passes, maximum + 1 (21) fails.
    assert len(ClubRequestCreate(**_request(executives=execs(20))).executives) == 20
    with pytest.raises(ValidationError) as exc:
        ClubRequestCreate(**_request(executives=execs(21)))
    assert _error_fields(exc.value) == {"executives"}
