"""Build the local editor and an offline-only, standalone Pages directory."""

if __package__:
    from .build import ROOT, build as build_local, bundle
    from .public_policy import add_policy
else:
    from build import ROOT, build as build_local, bundle
    from public_policy import add_policy


def build():
    directory = ROOT / "dist/public"
    if directory.parent.is_symlink() or directory.is_symlink():
        raise ValueError("Pages output must not be a symlink")
    directory.mkdir(parents=True, exist_ok=True)
    for item in directory.iterdir():
        if item.name not in {"index.html", ".nojekyll"} or item.is_symlink() or not item.is_file():
            raise ValueError(f"Unexpected file in Pages output: {item}")

    build_local()
    html = bundle(public=True)
    html = add_policy(html)
    output = directory / "index.html"
    output.write_bytes(html.encode("utf8"))
    (directory / ".nojekyll").write_bytes(b"")
    print(output)
    return output


if __name__ == "__main__":
    build()
