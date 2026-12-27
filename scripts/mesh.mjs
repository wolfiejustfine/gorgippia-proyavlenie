// The studio HD exports are single-part, indexed triangle meshes in metres.
import { readFileSync,writeFileSync,mkdirSync } from 'node:fs'
import { MeshoptSimplifier as sim } from 'meshoptimizer'
const name=process.argv[2]
const bin=readFileSync('docs/proyavlenie/tripo/raw/'+name+'.glb')
const end=20+bin.readUInt32LE(12)
const json=JSON.parse(bin.toString('utf8',20,end))
const primitive=json.meshes[0].primitives[0]
function data(index,Type){
 const a=json.accessors[index],v=json.bufferViews[a.bufferView]
 if(v.byteStride)throw Error('interleaved data')
 return new Type(bin.buffer,bin.byteOffset+end+8+(v.byteOffset||0)+(a.byteOffset||0),a.count*(a.type==='VEC3'?3:1))
}
const pos=data(primitive.attributes.POSITION,Float32Array),indices=data(primitive.indices,Uint32Array)
await sim.ready
let [faces,error]=sim.simplify(indices,pos,3,3*26500,.0015,['RegularizeLight'])
let [remap,n]=sim.compactMesh(faces)
const verts=new Float32Array(3*n)
for(let i=0;i<remap.length;i++) if(remap[i]!==0xffffffff)verts.set(pos.subarray(3*i,3*i+3),3*remap[i])
console.log({name,original:indices.length/3,triangles:faces.length/3,n,error})
mkdirSync('.qa/models',{recursive:true})
writeFileSync('.qa/models/'+name+'.json',JSON.stringify({verts:Array.from(verts),indices:Array.from(faces)}))

