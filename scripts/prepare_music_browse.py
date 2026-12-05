"""Build small discovery, alphabetical directory and token-search shards offline."""
import json
import re
import hashlib
from pathlib import Path
from collections import defaultdict

ROOT = Path(__file__).resolve().parents[1] / 'public/data/music-catalog'

def write(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':'))+'\n')

def normalize(value):
    return re.sub(r'[^a-z0-9]+', ' ', value.lower()).strip()

def prepare(root=ROOT):
    artists = json.loads((root/'artists-index.json').read_text())
    search = defaultdict(list)
    letters = defaultdict(list)
    featured_tracks = []
    for n, artist in enumerate(artists):
        name = normalize(artist['name'])
        letters[name[0].upper() if name and name[0].isalpha() else '#'].append(artist)
        for token in set(name.split()):
            if len(token) >= 2:
                search['a-'+token[:2]].append(artist)
        data = json.loads((root/artist['data']).read_text())
        for i, t in enumerate(data.get('tracks', [])):
            track = {'id':str(t.get('song_id') or i)+'-'+str(i), 'title':t.get('title') or 'Untitled', 'artist':artist['name'], 'artistId':artist['id'], 'audioUrl':t.get('audio_url',''), 'cover':t.get('cover') or artist.get('imageUrl','')}
            if n < 20 and i == 0:
                featured_tracks.append(track)
            item = {'id':track['id'], 'title':track['title'], 'artist':artist['name'], 'artistId':artist['id']}
            for token in set(normalize(track['title']).split()):
                if len(token)>=3:
                    search['s-'+token[:3]].append(item)
    manifest = {}
    for key, items in search.items():
        filekey=hashlib.sha256(key.encode()).hexdigest()[:16]
        pages = [items[i:i+200] for i in range(0,len(items),200)]
        manifest[key]={'key':filekey,'pages':len(pages),'count':len(items)}
        for i,page in enumerate(pages):
            write(root/'search'/f'{filekey}-{i+1}.json',page)
    write(root/'search-manifest.json',manifest)
    alphabet = {}
    for letter, items in letters.items():
        items.sort(key=lambda x:x['name'].lower())
        alphabet[letter]=len(items)
        for i in range(0,len(items),48):
            write(root/'alphabet'/f'{"other" if letter=="#" else letter}-{i//48+1}.json',{'items':items[i:i+48],'total':len(items)})
    write(root/'browse.json',{'totalArtists':len(artists),'totalTracks':sum(a['trackCount'] for a in artists),'artists':artists[:24],'tracks':featured_tracks[:12],'alphabet':alphabet})
    print(f'Prepared {len(artists)} artists, {len(search)} search shards, {len(featured_tracks)} discovery songs')

if __name__=='__main__':
    prepare()
