import pytest

from api.redirect_handler import extract_redirect_destination


@pytest.mark.parametrize(
    "url",
    [
        "https://redirect.example.com/?url=https://google.com",
        "https://redirect.example.com/?target=https://google.com",
        "https://redirect.example.com/?destination=https://google.com",
        "https://redirect.example.com/?next=https://google.com",
        "https://redirect.example.com/?redirect=https://google.com",
    ],
)
def test_extract_common_redirect_parameters(url):
    assert extract_redirect_destination(url) == "https://google.com"


def test_extract_url_encoded_destination():
    url = (
        "https://redirect.example.com/"
        "?url=https%3A%2F%2Fgoogle.com%2Faccount"
    )

    assert (
        extract_redirect_destination(url)
        == "https://google.com/account"
    )


def test_return_none_when_no_redirect_parameter_exists():
    url = "https://google.com/account"

    assert extract_redirect_destination(url) is None


def test_reject_javascript_destination():
    url = "https://redirect.example.com/?url=javascript%3Aalert(1)"

    assert extract_redirect_destination(url) is None


def test_reject_non_http_destination():
    url = "https://redirect.example.com/?url=ftp%3A%2F%2Fexample.com"

    assert extract_redirect_destination(url) is None
