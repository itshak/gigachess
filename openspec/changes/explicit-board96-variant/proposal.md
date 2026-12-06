# Explicit Board96 variant identity
Add native fromFenWithVariant/withVariant and variant accessor matching the
Rust explicit construction contract. Preserve legacy inference and byte 78,
all hashes and moves2. Validate shared vectors before publication.
