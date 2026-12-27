"""Blender 5.1 --background --factory-startup --python scripts/finish.py -- key"""
import sys,math,json,bpy,bmesh,numpy as np
from pathlib import Path
name=sys.argv[-1]
d=json.loads(Path('.qa/models/'+name+'.json').read_text())
p=np.array(d['verts']).reshape(-1,3)
if name=='key':
    # Align to the shaft, remove reference-photo roll and set the tabletop normal.
    normal=np.linalg.eigh(np.cov(p.T))[1][:,0]
    normal*=np.sign(normal[2])
    u=np.array([1.,.38,0])
    v=np.cross(normal,u)
    v/=np.linalg.norm(v)
    p=p@np.stack([np.cross(v,normal),v,normal],1)
    p*=.107/np.ptp(p[:,0])
else:
    # Feet on XY. Source is glTF Y-up.
    axis=np.array([-.008,1.,.026])
    axis/=np.linalg.norm(axis)
    lateral=np.cross(axis,[0.,0.,1.])
    lateral/=np.linalg.norm(lateral)
    p=p@np.stack([lateral,np.cross(axis,lateral),axis],1)
    # Recenter the slightly tilted aperture over the base using circular section fits.
    def centre(section):
        xy=section[:,:2]
        return np.linalg.lstsq(np.c_[xy*2,np.ones(len(xy))],(xy**2).sum(1),rcond=None)[0][:2]
    base=centre(p[(p[:,2]<.07)&(np.linalg.norm(p[:,:2],axis=1)>.47)])
    aperture=centre(p[(p[:,2]>.54)&(np.linalg.norm(p[:,:2],axis=1)<.32)])
    p[:,:2]-=base+(aperture-base)*np.clip((p[:,2:3]-.04)/.56,0,1)
    p*=.071/np.ptp(p[:,0])
p-=(p.min(0)+p.max(0))/2
print('Bounds (m)',p.min(0),p.max(0))
bpy.ops.wm.read_factory_settings(use_empty=True)
m=bpy.data.meshes.new(name)
m.from_pydata(p.tolist(),[],np.array(d['indices']).reshape(-1,3).tolist())
m.validate()
o=bpy.data.objects.new(name,m)
bpy.context.collection.objects.link(o)
bpy.context.view_layer.objects.active=o
o.select_set(True)
bm=bmesh.new()
bm.from_mesh(m)
if name=='loupe':
    # Split the paint boundary through the triangles instead of along jagged existing edges.
    for height in (.248,-.435):
        bmesh.ops.bisect_plane(bm,geom=list(bm.verts)+list(bm.edges)+list(bm.faces),
            plane_co=(0,0,np.ptp(p[:,2])*height),plane_no=(0,0,1),dist=1e-8)
    bmesh.ops.triangulate(bm,faces=list(bm.faces))
bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
print('Non-manifold edges:',sum(not e.is_manifold for e in bm.edges),'volume',bm.calc_volume())
bm.to_mesh(m)
bm.free()
bpy.ops.object.shade_smooth()
def surface(title,rgb,metal,rough):
    a=bpy.data.materials.new(title)
    a.use_nodes=True
    sh=a.node_tree.nodes.get('Principled BSDF')
    sh.inputs['Base Color'].default_value=(*rgb,1)
    sh.inputs['Metallic'].default_value=metal
    sh.inputs['Roughness'].default_value=rough
    m.materials.append(a)
if name=='key':
    surface('Antique iron',(.18,.128,.088),.82,.38)
else:
    surface('Blackened brass',(.045,.033,.026),.68,.46)
    surface('Brass',(.7,.332,.085),.86,.28)
    h=np.ptp(p[:,2])
    for f in m.polygons:
        if f.center.z>h*.248 or f.center.z<-h*.435:f.material_index=1
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(63),island_margin=.002)
bpy.ops.object.mode_set(mode='OBJECT')
bpy.ops.export_scene.gltf(filepath=str(Path('src/assets/models/'+name+'.glb').absolute()),export_format='GLB',export_normals=True,export_texcoords=True,export_yup=True)
