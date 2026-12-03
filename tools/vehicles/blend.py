"""Minimal Blender 5.x .blend reader (zstd, 64-bit, little-endian).

Written to inspect / extract the vehicle .blend assets of the Frontier repository.
"""
import struct
import zstandard

import numpy as np

ME, OB, MA = 0x0000454D, 0x0000424F, 0x0000414D
PRIM = {'char': 'b', 'uchar': 'B', 'short': 'h', 'ushort': 'H', 'int': 'i', 'uint': 'I',
        'int64_t': 'q', 'uint64_t': 'Q', 'float': 'f', 'double': 'd',
        'int8_t': 'b', 'uint8_t': 'B', 'int16_t': 'h', 'uint16_t': 'H', 'int32_t': 'i', 'uint32_t': 'I'}


class Blend:
    def __init__(self, path):
        raw = open(path, 'rb').read()
        if raw[:4] == b'\x28\xb5\x2f\xfd':
            dctx = zstandard.ZstdDecompressor()
            out, rest = b'', raw
            while rest[:4] == b'\x28\xb5\x2f\xfd':
                obj = dctx.decompressobj()
                out += obj.decompress(rest)
                rest = obj.unused_data
            raw = out
        assert raw[:7] == b'BLENDER', raw[:12]
        self.endian = '<' if raw[12:13] == b'v' else '>'
        self.version = int(raw[13:17])
        self.hdr = 17
        self.data = raw
        self.blocks = []          # (code, len, old, sdna, nr, payload_offset)
        self.by_old = {}
        self._read_blocks()
        self._read_dna()

    # ---------------------------------------------------------------- blocks
    def _read_blocks(self):
        d, e = self.data, self.endian
        fmt = e + 'iiQqii'
        size = struct.calcsize(fmt)
        off = self.hdr
        while off < len(d):
            code, sdna, old, ln, nr, fl = struct.unpack_from(fmt, d, off)
            payload = off + size
            self.blocks.append((code, ln, old, sdna, nr, payload))
            if old:
                self.by_old[old] = (payload, ln, code, sdna, nr)
            off = payload + ln
            if code == 0x454E4442:  # ENDB
                break

    # ------------------------------------------------------------------ dna
    def _read_dna(self):
        d, e = self.data, self.endian
        blk = [b for b in self.blocks if b[0] == 0x31414E44][0]
        off = blk[5]
        assert d[off:off + 4] == b'SDNA'
        off += 4

        def names(tag):
            nonlocal off
            assert d[off:off + 4] == tag, (tag, d[off:off + 4])
            off += 4
            n = struct.unpack_from(e + 'i', d, off)[0]
            off += 4
            start = off
            out = []
            for _ in range(n):
                end = d.index(b'\0', off)
                out.append(d[off:end].decode('latin1'))
                off = end + 1
            off = start + ((off - start + 3) & ~3)
            return out

        self.sdna_names = names(b'NAME')
        self.sdna_types = names(b'TYPE')
        assert d[off:off + 4] == b'TLEN'
        off += 4
        tstart = off
        n = len(self.sdna_types)
        self.sdna_tlen = struct.unpack_from(e + '%dH' % n, d, off)
        off += 2 * n
        off = tstart + ((off - tstart + 3) & ~3)
        assert d[off:off + 4] == b'STRC'
        off += 4
        nstruct = struct.unpack_from(e + 'i', d, off)[0]
        off += 4
        self.structs = []
        self.struct_by_name = {}
        self.type_index = {t: i for i, t in enumerate(self.sdna_types)}
        for _ in range(nstruct):
            t, nf = struct.unpack_from(e + 'HH', d, off)
            off += 4
            fields = []
            foff = 0
            for _ in range(nf):
                ft, fn = struct.unpack_from(e + 'HH', d, off)
                off += 4
                size = self._field_size(self.sdna_types[ft], self.sdna_names[fn])
                fields.append((self.sdna_names[fn], self.sdna_types[ft], size, foff))
                foff += size
            s = {'type': self.sdna_types[t], 'fields': fields, 'size': foff, 'nr': t}
            self.structs.append(s)
            self.struct_by_name.setdefault(self.sdna_types[t], s)

    def _field_size(self, typ, name):
        base = self.sdna_tlen[self.type_index[typ]]
        if name.startswith('*') or name.startswith('(*'):
            return 8
        mult = 1
        i = name.find('[')
        while i != -1:
            j = name.index(']', i)
            mult *= int(name[i + 1:j])
            i = name.find('[', j)
        return base * mult

    # --------------------------------------------------------------- parsing
    def parse(self, sname, off):
        s = self.struct_by_name[sname]
        out = {}
        for (fn, ft, size, foff) in s['fields']:
            o = off + foff
            base = fn.split('[')[0]
            if fn.startswith('*') or fn.startswith('(*'):
                out['*' + base.lstrip('*')] = struct.unpack_from('<Q', self.data, o)[0]
            elif ft in PRIM:
                if '[' in fn:
                    i = fn.find('[')
                    cnt = 1
                    while i != -1:
                        j = fn.index(']', i)
                        cnt *= int(fn[i + 1:j])
                        i = fn.find('[', j)
                    fmt = PRIM[ft]
                    item = struct.calcsize(fmt)
                    if ft == 'char':
                        out[base] = self.data[o:o + cnt]
                    else:
                        out[base] = list(struct.unpack_from('<%d%s' % (cnt, fmt), self.data, o))
                else:
                    out[base] = struct.unpack_from('<' + PRIM[ft], self.data, o)[0]
            elif ft in self.struct_by_name:
                out[base] = self.parse(ft, o)
            else:
                out[base] = None
        return out

    def parse_block(self, block):
        return self.parse(self.structs[block[3]]['type'], block[5])

    def cstr(self, ptr):
        if not ptr or ptr not in self.by_old:
            return None
        p, ln = self.by_old[ptr][0], self.by_old[ptr][1]
        return self.data[p:p + ln].split(b'\0')[0].decode('latin1')

    def raw(self, ptr, dtype):
        """Raw array stored in the block addressed by `ptr`."""
        if not ptr or ptr not in self.by_old:
            return None
        p, ln = self.by_old[ptr][0], self.by_old[ptr][1]
        return np.frombuffer(self.data, dtype='<' + dtype, count=ln // np.dtype(dtype).itemsize, offset=p).copy()

    # ----------------------------------------------------------------- mesh
    def mesh(self, block):
        m = self.parse_block(block)
        res = {'name': m['id']['name'].decode('latin1').rstrip('\0')[2:], 'totvert': m['totvert'], 'totpoly': m['totpoly'],
               'totloop': m['totloop'], 'totcol': m['totcol'], 'mats': [], 'attrs': {}}
        st = m['attribute_storage']
        if st and st.get('*dna_attributes') in self.by_old:
            p = self.by_old[st['*dna_attributes']][0]
            A = self.struct_by_name['Attribute']
            for i in range(st['dna_attributes_num']):
                o = p + i * A['size']
                namep = struct.unpack_from('<Q', self.data, o)[0]
                dt, dom, stt = struct.unpack_from('<hbb', self.data, o + 8)
                datap = struct.unpack_from('<Q', self.data, o + 16)[0]
                nm = self.cstr(namep)
                arr = None
                if datap in self.by_old:
                    q = self.by_old[datap][0]
                    qs = self.structs[self.by_old[datap][3]]
                    if qs['type'] == 'AttributeArray':
                        rawp, size = struct.unpack_from('<Qq', self.data, q)
                        arr = (rawp, size)
                res['attrs'][nm] = (dt, dom, stt, arr)
        matp = m.get('*mat')
        if matp in self.by_old:
            p = self.by_old[matp][0]
            for i in range(m['totcol']):
                ptr = struct.unpack_from('<Q', self.data, p + i * 8)[0]
                res['mats'].append(self.material(ptr))
        return res

    def material(self, ptr):
        if ptr not in self.by_old:
            return None
        blk = [x for x in self.blocks if x[2] == ptr and x[0] == MA]
        if not blk:
            return None
        m = self.parse_block(blk[0])
        return m['id']['name'].decode('latin1').rstrip('\0')[2:]

    def object(self, block):
        o = self.parse_block(block)
        res = {'name': o['id']['name'].decode('latin1').rstrip('\0')[2:], 'type': o['type'], 'data': o.get('*data'),
               'loc': o['loc'], 'rot': o['rot'], 'quat': o['quat'], 'size': o['size'], 'rotmode': o['rotmode'],
               'parent': o.get('*parent'), 'mods': [], 'flag': o['flag']}
        first = o['modifiers']['*first'] if isinstance(o['modifiers'], dict) else None
        while first and first in self.by_old:
            p = self.by_old[first][0]
            st = self.structs[self.by_old[first][3]]
            md = self.parse('ModifierData', p)
            res['mods'].append((first, md['type'], st['type'], md['name'].decode('latin1').rstrip('\0')))
            first = md['*next']
        return res
