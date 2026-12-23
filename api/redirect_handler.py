from urllib.parse import urlsplit, parse_qs


# Query parameters commonly used to store redirect destinations.
REDIRECT_PARAMETERS = {
    "url",
    "target",
    "destination",
    "next",
    "redirect",
    "redirect_url",
    "return_url",
    "continue",
}


def extract_redirect_destination(url):
    """
    Extract a destination URL from a supported redirect parameter.

    This function only parses the supplied URL.
    It never visits or follows the destination.

    Args:
        url (str): Original URL.

    Returns:
        str | None: Valid HTTP/HTTPS destination, or None.
    """

    try:
        parsed_url = urlsplit(url.strip())
        parameters = parse_qs(parsed_url.query)

    except (ValueError, AttributeError):
        return None

    # Check supported redirect parameters.
    for parameter in REDIRECT_PARAMETERS:

        values = parameters.get(parameter)

        if not values:
            continue

        for value in values:

            candidate = value.strip()

            try:
                destination = urlsplit(candidate)

                if (
                    destination.scheme.lower() in ("http", "https")
                    and destination.hostname
                    and not destination.username
                    and not destination.password
                ):
                    return candidate

            except ValueError:
                continue

    return None
