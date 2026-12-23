"""Snow and the clutch form their own optional GLB. Place at the creature origin."""
import numpy as np
from scipy import ndimage as ndi
from skimage.measure import marching_cubes

from geometry import Asset, Part, smooth, unit
from surface import material, tile, relief


def position(u,v,y):
    # Local tangent of the snow's broken edge, inward depth and height.
    return np.stack((1.933+.747*u+.6648*v,y,1.693+.6648*u-.747*v),axis=-1)


def pearl(r,h,lean):
    v,u=np.meshgrid(np.linspace(0,1,18),np.linspace(0,1,32),indexing='ij')
    ring=np.sin(v*np.pi)
    y=np.cos(v*np.pi)
    x=ring*np.cos(u*2*np.pi)
    z=ring*np.sin(u*2*np.pi)
    p=np.stack((r*(1-.112*y)*x+lean*y,h*(1+y),r*(1-.112*y)*z),axis=-1)
    n=unit(np.stack((x,y,z),axis=-1))
    i=np.arange(u.size).reshape(u.shape)[:-1,:-1].ravel()
    tri=np.vstack((np.c_[i,i+1,i+32],np.c_[i+1,i+33,i+32]))
    return p.reshape(-1,3),n.reshape(-1,3),np.c_[u.ravel(),v.ravel()],tri


def eggs(asset,rng):
    # Separately mottled soft ochre shells, the crowns shaded by damp snow.
    n=512
    stain = tile(rng,n,4,8)
    body = tile(rng,n,.86)
    pores = tile(rng,n,0)
    spots = smooth(1.71,3.8,.72*stain+body+.27*pores)
    ink = smooth(1.87,3.3,body*.52+tile(rng,n,2,4))
    c=(.88+.06*stain+.068*body+.065*pores-.26*spots)[...,None]*[1,.837,.66]
    c-=ink[...,None]*[.288,.362,.341]
    material(asset,'Speckled ochre',c,relief(.128*pores+.098*body+.25*spots),.441+.046*pores,.72)
    positions,normals,uvs,colours,tris=[],[],[],[],[]
    for i,(u,v,r,h,lean) in enumerate([(-.341,.038,.16,.193,-.039),(0,-.015,.169,.207,.027),(.353,.019,.172,.205,.048)]):
        p,n,uv,f=pearl(r,h,lean)
        uv*=np.array([1.66,.79])
        uv+=rng.random(2)
        c=(.218+.781*smooth(0,.115,p[:,1])*(1-smooth(.2,.37,p[:,1])))[:,None]*[.914,.814,.689]
        positions.append(p+position(u,v,0))
        normals.append(n)
        colours.append(c)
        uvs.append(uv)
        tris.append(f+i*len(p))
    part=Part(0,dict(POSITION=np.vstack(positions),NORMAL=np.vstack(normals),TEXCOORD_0=np.vstack(uvs),
                     COLOR_0=np.vstack(colours)),np.vstack(tris))
    part.smooth_basis()
    part.reduce(2100)
    asset.primitive(part)


def bank(asset,rng):
    n=512
    granule=tile(rng,n,.79)
    frost=tile(rng,n,0)
    facets=smooth(.92,1.81,frost+granule*.4)
    pigments=(.867+.056*granule+.09*frost)[...,None]*[.914,.958,1.]
    material(asset,'Thawing crystals',pigments,relief(.335*granule+.18*frost),.81+.04*granule-.342*facets,1.)
    # Smoothly join a broken overhang, sheltered crown and a sloping drift.
    step=.0125
    origin=np.array([-.87,-.57,-.15])
    u,v,h=np.mgrid[-.87:.94:step,-.57:1.425:step,-.15:.735:step].astype('f')
    def pile(x,z,y,rx,rz,ry):
        return ry*(np.sqrt(((u-x)/rx)**2+((v-z)/rz)**2+((h-y)/ry)**2)-1.)
    field=pile(.05,.241,.414,.616,.522,.104)
    for mound in [(-.238,.154,.439,.336,.369,.109),(-.388,.114,.395,.194,.348,.079),
                  (.186,.207,.396,.324,.448,.095),(.467,.29,.315,.249,.615,.141),
                  (.586,.22,.151,.197,.49,.236),(.16,.586,.187,.589,.623,.314),
                  (-.061,.864,.098,.545,.424,.218),(.363,.952,.129,.367,.312,.202)]:
        other=pile(*mound)
        field=np.minimum(field,other)-np.maximum(.074-np.abs(field-other),0)**2/(4*.074)
    x,y,z=position(u,v,h).transpose(3,0,1,2)
    # Leave an impression where the end of the tail lies on the drift.
    for cx,cy,cz,rx,ry,rz in [(2.84,.566,1.604,.274,.197,.237),(2.65,.477,1.83,.21,.122,.16),
                               (2.496,.434,1.938,.204,.085,.134),(2.96,.572,1.19,.28,.238,.49)]:
        field=np.maximum(field,ry*(1-np.sqrt(((x-cx)/rx)**2+((y-cy)/ry)**2+((z-cz)/rz)**2)))
    noise=rng.standard_normal(field.shape,dtype='f')
    field+=ndi.gaussian_filter(noise,2.1)*.091+ndi.gaussian_filter(noise,.82)*.012+noise*.001
    field=np.maximum(field,-h)
    p,tri,_,_=marching_cubes(field,level=0,spacing=(step,)*3,allow_degenerate=False)
    u,v,h=(p+origin).T
    p=position(u,v,np.maximum(0,h))
    # Marching cubes emits faces looking into the low-valued volume.
    tri=tri[:,::-1]
    normal=np.tile([0.,1.,0.],(len(p),1))
    uv=np.c_[u+.42*h,v-.73*h]*2.1
    colour=(.51+.463*smooth(.06,.434,h))[:,None]*[.895,.917,.98]
    snow=Part(1,dict(POSITION=p,NORMAL=normal,COLOR_0=colour,TEXCOORD_0=uv),tri)
    snow.smooth_basis()
    if snow.a['NORMAL'][h>.46,1].mean()<0:
        snow.tri=snow.tri[:,::-1]
        snow.smooth_basis()
    snow.c*= (1-.36*smooth(0,-.74,snow.a['NORMAL'][:,1]))[:,None]
    # The small grains come from the normal map. Leave more triangles at the lip.
    snow.reduce(11600,preserve_floor=False)
    asset.primitive(snow)


def melt(asset):
    asset.add('materials',dict(name='Meltwater',alphaMode='BLEND',doubleSided=True,
        pbrMetallicRoughness=dict(baseColorFactor=[.665,.824,1.,.51],roughnessFactor=.083,metallicFactor=.27)))
    p,n,uv,f=pearl(.022,.048,0)
    p[:,[0,2]]*=(1.03-.793*smooth(.022,.078,p[:,1]))[:,None]
    p+=position(.065,-.246,.28)
    c=np.ones_like(n)*(.58+.42*smooth(.338,.316,p[:,1]))[:,None]
    c+=.24*smooth(.355,.39,p[:,1])[:,None]
    drop=Part(2,dict(POSITION=p,NORMAL=n,COLOR_0=c),f)
    drop.smooth_basis()
    drop.reduce(215)
    asset.primitive(drop)


def clutch():
    asset=Asset('Three eggs on warm stone')
    rng=np.random.default_rng(945)
    eggs(asset,rng)
    bank(asset,rng)
    melt(asset)
    asset.export('clutch.glb')


if __name__=='__main__':
    clutch()
