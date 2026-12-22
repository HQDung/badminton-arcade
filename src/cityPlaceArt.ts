// The little isometric pictures on the city map, as SVG markup built once.
// Every string here is written by this module; nothing comes from outside.
// Isometric blocks: x to the right-down, y to the left-down, z up.
const iso=(x: number,y: number,z: number)=>[(x-y)*.87,(x+y)*.5-z]
const poly=(pts: number[][],fill: string,extra='')=>`<polygon points="${pts.map(([x,y,z])=>iso(x,y,z).map(n=>n.toFixed(1)).join(',')).join(' ')}" fill="${fill}" ${extra}/>`
export const shade=(hex: string,k: number)=>'#'+[1,3,5].map(i=>Math.round(Math.min(255,parseInt(hex.slice(i,i+2),16)*k)).toString(16).padStart(2,'0')).join('')
const box=(x: number,y: number,z: number,w: number,d: number,h: number,c: string)=>poly([[x,y+d,z],[x+w,y+d,z],[x+w,y+d,z+h],[x,y+d,z+h]],shade(c,.82))+poly([[x+w,y,z],[x+w,y+d,z],[x+w,y+d,z+h],[x+w,y,z+h]],shade(c,.66))+poly([[x,y,z+h],[x+w,y,z+h],[x+w,y+d,z+h],[x,y+d,z+h]],c)
const roof=(x: number,y: number,z: number,w: number,d: number,h: number,c: string)=>{const m=y+d/2;return poly([[x,y,z],[x+w,y,z],[x+w,m,z+h],[x,m,z+h]],shade(c,1.1))+poly([[x+w,y,z],[x+w,m,z+h],[x+w,y+d,z]],shade(c,.7))+poly([[x,y+d,z],[x+w,y+d,z],[x+w,m,z+h],[x,m,z+h]],c)}
const house=(x: number,y: number,w: number,d: number,h: number,wall: string,top: string)=>box(x,y,0,w,d,h,wall)+roof(x-4,y-4,h,w+8,d+8,h*.6,top)+box(x+w*.38,y+d,0,w*.24,2,h*.6,'#6b4a35')
const dot=(x: number,y: number,z: number,r: number,c: string)=>{const p=iso(x,y,z);return `<circle cx="${p[0]}" cy="${p[1]}" r="${r}" fill="${c}"/>`}
const line=(a: number[],b: number[],c: string,w=3)=>{const p=iso(a[0],a[1],a[2]),q=iso(b[0],b[1],b[2]);return `<line x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`}
const tree=(x: number,y: number,s=1)=>box(x-4,y-4,0,8,8,18*s,'#8a5f3c')+box(x-14*s,y-14*s,18*s,28*s,28*s,22*s,'#4f9a5b')+box(x-8*s,y-8*s,40*s,16*s,16*s,10*s,'#6cbb6d')
const lamp=(x: number,y: number,z: number,c: string)=>line([x,y,z+14],[x,y,z+4],'#33261f',2)+dot(x,y,z,8,c)
const ground=(c: string,s=58)=>box(-s,-s,-8,s*2,s*2,8,c)

const drawings = {
 'court': (): string =>box(-40,-52,0,80,104,3,'#2f9e6a')+line([-40,0,3],[40,0,3],'#fff',2)+line([0,-52,3],[0,52,3],'#fff',2)+line([-34,-46,3],[34,-46,3],'#fff',2)+line([-34,46,3],[34,46,3],'#fff',2)+box(-44,-2,3,3,3,28,'#333')+box(41,-2,3,3,3,28,'#333')+poly([[-42,0,16],[42,0,16],[42,0,30],[-42,0,30]],'#ffffffaa','stroke="#fff"')+dot(10,26,46,9,'#fff')+line([10,26,46],[20,26,66],'#fff',9),
 'ship': (): string =>box(-58,-22,-4,104,44,22,'#f4efe3')+poly([[46,-22,18],[70,0,18],[46,22,18]],'#f4efe3')+poly([[46,22,-4],[70,0,-4],[70,0,18],[46,22,18]],'#c9c2b2')+box(-44,-14,18,42,28,22,'#e8513a')+box(-36,-10,40,22,20,12,'#fff')+box(14,-3,18,6,6,58,'#7a5a3c')+poly([[20,0,74],[52,0,62],[20,0,50]],'#ffcf4d'),
 'fish': (): string =>box(-58,-18,0,86,36,8,'#a9764a')+box(-52,-14,8,14,14,16,'#4f86c6')+line([2,0,8],[52,0,70],'#5b3a26',5)+line([52,0,70],[58,14,4],'#fff',1.5)+dot(58,14,2,7,'#e8513a')+box(28,28,0,26,10,8,'#ff8f4f')+poly([[28,33,4],[16,26,10],[16,40,0]],'#ff8f4f')+dot(48,38,7,2,'#222'),
 'pho': (): string =>house(-40,-34,70,56,42,'#ffe3b0','#b9452f')+box(-14,30,0,34,24,12,'#8a5f3c')+box(-10,32,12,26,20,12,'#f7f7f2')+box(-6,35,22,18,14,3,'#d98b3a')+line([-2,42,30],[-6,42,48],'#fff',4)+line([10,42,30],[14,42,50],'#fff',4)+lamp(36,30,34,'#e8513a'),
 'grocery': (): string =>box(-46,-36,0,84,58,40,'#a8c9a0')+box(-50,-40,40,92,66,7,'#2f7472')+[0,1,2,3,4,5].map(i=>box(-44+i*13,18,26,13,16,6,i%2?'#f2e6cf':'#2f7472')).join('')+box(-36,32,0,18,18,16,'#c8913f')+box(-10,36,0,18,18,12,'#c8913f')+dot(-27,41,22,6,'#f08c2e')+dot(-1,45,18,6,'#6cbb6d'),
 'bus': (): string =>box(-48,-44,0,4,4,36,'#555')+box(8,-44,0,4,4,36,'#555')+box(-54,-50,36,74,22,6,'#3f7fb0')+box(-42,-8,8,92,40,38,'#ffc23d')+[0,1,2,3].map(i=>box(-34+i*21,32,26,15,2,14,'#cbeaf5')).join('')+dot(-22,34,8,11,'#26313c')+dot(28,34,8,11,'#26313c')+dot(-22,34,8,4,'#cfd6da')+dot(28,34,8,4,'#cfd6da'),
 'square': (): string =>box(-36,-36,0,72,72,12,'#b9a58c')+box(-28,-28,12,56,56,2,'#5cc3e0')+box(-7,-7,12,14,14,26,'#dfe6e8')+line([0,0,38],[-18,0,54],'#bdeeff',5)+line([0,0,38],[18,0,54],'#bdeeff',5)+line([0,0,38],[0,0,66],'#bdeeff',6),
 'garden': (): string =>box(-34,-34,0,68,68,8,'#5f8f4a')+[0,1,2,3].map(i=>box(-18+i*2,-18+i*2,8+i*22,36-i*4,36-i*4,22,i%2?'#c4392f':'#f0e2cf')).join('')+box(-14,-14,96,28,28,4,'#26333c')+box(-8,-8,100,16,16,14,'#ffe27a')+box(-11,-11,114,22,22,6,'#26333c')+box(20,22,8,24,9,8,'#a9704a'),
 'nursing': (): string =>house(-46,-34,88,52,52,'#fdf6e8','#d9584a')+[0,1,2].map(i=>box(-36+i*28,18,30,14,2,14,'#8fd0e8')).join('')+`<path transform="translate(${iso(-2,18,82)})" d="M0 12C-20-2-12-20 0-8C12-20 20-2 0 12Z" fill="#e8513a" stroke="#fff" stroke-width="3"/>`,
 'race': (): string =>box(-12,-6,8,22,18,6,'#3f7fb0')+box(-12,-6,14,4,18,20,'#3f7fb0')+`<circle cx="-12" cy="6" r="14" fill="none" stroke="#1d2b36" stroke-width="5"/><circle cx="16" cy="10" r="6" fill="#1d2b36"/>`+box(36,-52,0,4,4,48,'#555')+poly([[40,-50,48],[68,-50,42],[40,-50,32]],'#e8513a'),
 'park': (): string =>tree(-28,-22,1.2)+tree(32,-34,.9)+tree(-36,32,.8)+line([20,30,0],[30,-10,88],'#fff',1.5)+`<path transform="translate(${iso(30,-10,96)})" d="M0-22L18 0 0 22-18 0Z" fill="#e8513a" stroke="#fff" stroke-width="3"/>`+dot(20,30,14,8,'#f2c79c')+box(14,24,0,12,12,10,'#3f7fb0'),
 'am-thuc': (): string =>([[-44,0],[0,0],[44,0]] as const).map(([x,y])=>box(x-15,y-12,0,30,24,18,'#6d675e')+line([x,y,18],[x,y,44],'#666',3)+box(x-20,y-18,44,40,36,7,'#e8b23f')).join(''),
 'cho': (): string =>([[-60,'#7ad0ff'],[-20,'#e46f6f'],[20,'#7ad0ff'],[60,'#e46f6f']] as const).map(([x,c])=>box(x-15,-12,0,30,26,18,'#a9704a')+dot(x-6,8,22,6,'#f08c2e')+dot(x+7,8,22,6,'#6cbb6d')+line([x,0,18],[x,0,46],'#8a5a3b',3)+box(x-18,-16,46,36,34,7,c)).join(''),
 'the-thao': (): string =>box(-44,-44,0,88,88,3,'#5f8f6a')+line([0,-44,3],[0,44,3],'#fff',2)+box(-46,-2,3,4,4,44,'#333')+box(42,-2,3,4,4,44,'#333')+poly([[-42,0,24],[42,0,24],[42,0,46],[-42,0,46]],'#ffffff88','stroke="#fff" stroke-width="3"')+dot(-8,32,30,10,'#fff')+line([-8,32,30],[-20,32,54],'#fff',11)+line([14,30,3],[34,30,26],'#3f7fb0',5)+`<ellipse cx="${iso(42,30,36)[0]}" cy="${iso(42,30,36)[1]}" rx="9" ry="12" fill="none" stroke="#3f7fb0" stroke-width="4"/>`,
 'vuon-rau': (): string =>[-38,-10,18].map(y=>box(-48,y,0,96,18,6,'#7a5033')+[-36,-12,12,36].map(x=>box(x-8,y+3,6,16,12,12,y===-10?'#f08c2e':'#6cbb6d')).join('')).join('')+box(36,42,0,5,5,40,'#8a5f3c')+box(26,42,28,26,5,5,'#8a5f3c')+dot(38,45,46,10,'#f2c79c')+box(30,38,48,18,14,6,'#d8b24a'),
 'khu-dan-cu': (): string =>['#e8d9b8','#d9c3a0','#cfd9c2'].map((c,i)=>house(-22+[14,0,-14][i],-62+i*42,46,32,30,c,'#b05a45')).join(''),
 'san-khau': (): string =>box(-52,-30,0,104,66,16,'#8a5f3c')+box(-52,-36,16,104,6,58,'#7b2f8f')+box(-52,-30,16,16,4,58,'#c4563d')+box(36,-30,16,16,4,58,'#c4563d')+poly([[-40,-20,78],[-4,14,17],[24,10,17]],'#fff3a055')+poly([[40,-20,78],[-20,10,17],[10,18,17]],'#9fe8ff55')+dot(0,4,40,9,'#f2c79c')+box(-6,-2,16,12,12,18,'#e8513a')+`<text x="24" y="-44" font-size="28" fill="#ffd84d">♪</text>`,
 'nghia-trang': (): string =>[-40,-14,14,40].map(x=>box(x-5,2,0,10,12,44,'#d3a55c')).join('')+box(-48,0,44,96,16,8,'#d3a55c')+roof(-60,-10,52,120,36,22,'#a9533a')+box(-18,2,66,36,12,16,'#d3a55c')+roof(-30,-6,82,60,28,18,'#a9533a')+lamp(-27,16,30,'#ff7a3c')+lamp(27,16,30,'#ffb545')+box(-44,36,0,18,8,22,'#949e98')+box(28,38,0,18,8,22,'#949e98')+dot(46,-4,100,12,'#fff6c8'),
}

export const placeArt = Object.fromEntries(Object.entries(drawings).map(([id, draw]) => [id, draw()])) as Record<keyof typeof drawings, string>

// The slab a picture stands on by itself, off the map.
const slabs: Record<keyof typeof drawings, string> = { court: '#d7c49a', ship: '#2b7d9c', fish: '#2b7d9c', pho: '#c9a77d', grocery: '#c9a77d', bus: '#9aa7ae', square: '#e3d3ad', garden: '#e3d3ad', nursing: '#c9d8a8', race: '#8cbf6e', park: '#8cbf6e', 'am-thuc': '#b9a48a', cho: '#d0b78f', 'the-thao': '#d7c49a', 'vuon-rau': '#9a6b45', 'khu-dan-cu': '#c9d8a8', 'san-khau': '#5a4a78', 'nghia-trang': '#3f5f4b' }
const lapArt = '<ellipse cx="0" cy="0" rx="82" ry="44" fill="none" stroke="#c4684a" stroke-width="20"/><ellipse cx="0" cy="0" rx="82" ry="44" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="8 8"/>'
export const placeGround = (id: keyof typeof drawings) => ground(slabs[id]) + (id === 'race' ? lapArt : '')
// A tree on its own, for the ground between the places.
export const treeArt = tree(0, 0)
