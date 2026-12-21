# Basics of Installing Audio Models Locally

Only for explicit installation in the local experimental runtime. It does not run inference, read credentials or works in the browser, or provide a way to adopt candidates or publish. Voice-over remains under the existing workflow for line-by-line production, HTTP evidence, listening review and audio selection, and binding for consumption.

`pinned_model_install.py` uses each workflow’s own full repository revision and manifest of file sizes and SHA-256 hashes or Git blob IDs. The limits are 256 files and 32 GiB in total, and 16 GiB per file, with 8 GiB of free space left after installation. Two download workers make one bounded curl invocation per file; downloads resume only when the script is explicitly run again. A mirror must be explicitly selected via a parameter, and the bytes received must still match the original pinned hash. The model path, existing files and their identity, partial downloads, and concurrent installations are all checked. On failure, the original bytes and partial files are kept; the script does not automatically retry or overwrite corrupted files.

After installation, verify each file again and generate a `storyforge-model-lock.json` compatible with existing Qwen readers. First write a separate temporary seal in full and sync it with fsync, then replace the original atomically. If interrupted, retain the original seal and the temporary file for inspection. This neither replaces runtime checks of the model license, code, and dependencies nor converts a model license into rights to works, characters, or reference media.

The test only simulates the transfer of public files; it does not download model weights or call the model:

```sh
python3 -m unittest discover -s scripts/avg-local-audio -p 'test_*.py' -v
python3 -m unittest discover -s scripts/avg-local-voice -p 'test_*.py' -v
```

The current validation environment is the local macOS machine. Locks and runtimes on other systems still need to be validated separately. The build cache can be rebuilt. This installer does not clean up model weights, original images and audio, failed outputs, or user backups.
