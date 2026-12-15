"""Append smaller embedded textures before gltfpack strips unused bytes (macOS)."""
from pathlib import Path
import json, struct, sys, tempfile, subprocess

data = Path(sys.argv[1]).read_bytes()
end = 20 + struct.unpack_from('<I', data, 12)[0]
doc = json.loads(data[20:end])
blob = bytearray(data[end+8:])
with tempfile.TemporaryDirectory() as folder:
    for image in doc['images']:
        view = doc['bufferViews'][image['bufferView']]
        start = view.get('byteOffset', 0)
        path = Path(folder) / ('src.' + image['mimeType'].split('/')[-1])
        path.write_bytes(blob[start:start+view['byteLength']])
        subprocess.run(['sips', '-Z', '1024', str(path)], check=True, stdout=subprocess.DEVNULL)
        resized = path.read_bytes()
        view.update(byteOffset=len(blob), byteLength=len(resized))
        blob.extend(resized)
        blob.extend(bytes(-len(blob) % 4))
doc['buffers'][0]['byteLength'] = len(blob)
meta = json.dumps(doc).encode()
meta += b' ' * (-len(meta) % 4)
Path(sys.argv[2]).write_bytes(struct.pack('<4sIII4s', b'glTF', 2, 28+len(meta)+len(blob),
    len(meta), b'JSON') + meta + struct.pack('<I4s', len(blob), b'BIN\0') + blob)
