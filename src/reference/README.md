# Historical reference engine — development only
The prior object-shaped implementation is retained solely for differential
tests and controlled benchmark comparisons. Nothing under this directory is
exported or included in the npm tarball. No production module imports it.
New product code must use Board96, not these files. Removing these historical
controls from the repository after final acceptance is optional, but shipping
them or using them as a runtime fallback is forbidden.
