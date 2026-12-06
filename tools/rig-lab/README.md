# Lisa source sync

Run `python3 tools/rig-lab/sync-lisa.py` with the Rive CLI installed to pull the linked Editor file from `rive.yaml`, validate it, and export local runtime/poster assets. The sync stages its own source; it does not use checked-in RML fragments.

The retired local RML snapshot and layered gift-poster renderer depended on the removed welcome gift pieces. Their last version is available in Git history before the welcome gift cleanup. Restore the complete historical source and assets together in a separate checkout if needed.

The live welcome uses `assets/rig-lab/lisa-idle.webp` and `assets/images/welcome/background.webp`; its circular reveal is independent of the Rive rig.
