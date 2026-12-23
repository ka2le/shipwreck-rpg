"""Tiled microrelief for ice-scored slate, horn, flue membranes and the clutch."""
import numpy as np
from scipy import ndimage as ndi

from geometry import unit, smooth


def tile(rng, n, size=1, grain=None):
    a = rng.standard_normal((n,n))
    if size: a = ndi.gaussian_filter(a, (size,size if grain is None else grain), mode='wrap')
    return a/a.std()


def relief(height):
    du=(np.roll(height,-1,1)-np.roll(height,1,1))*.5
    dv=(np.roll(height,-1,0)-np.roll(height,1,0))*.5
    # Image coordinates run with glTF t, from the top of the image to the bottom.
    return .5+.5*unit(np.stack((-du,-dv,np.ones_like(du)),axis=2))


def scores(rng,n):
    # Clusters of fine scars running across, and occasionally with, the grain.
    scratches=np.zeros((n,n))
    for _ in range(124):
        centre=rng.uniform(0,n,2)
        angle=rng.normal(.45,.42) + rng.choice([0,0,0,1.3])
        axis=np.array([np.cos(angle),np.sin(angle)])
        ortho=axis[::-1]*[-1,1]
        for j in range(rng.integers(1,5)):
            length=n*rng.uniform(.012,.153)
            d=np.linspace(-1,1,int(length*4))
            v=centre+np.outer(d*length/2,axis)+np.outer(rng.normal(0,3)+rng.normal(0,1.3)*d**2,ortho)
            i,k=np.rint(v).astype(int).T%n
            np.maximum.at(scratches,(i,k),np.sqrt(1-d*d)*rng.uniform(.35,1))
    return ndi.gaussian_filter(scratches,.52,mode='wrap')


def stone(rng,n=512):
    flecks=tile(rng,n,0)
    pores=tile(rng,n,.81)
    veins=tile(rng,n,7,3)
    fault=tile(rng,n,21)+.53*tile(rng,n,9)+.23*tile(rng,n,3)+.12*pores
    strata=tile(rng,n,23,1.68)
    cracks=np.exp(-np.abs(fault)*9)
    ash=tile(rng,n,2.1)+.46*pores
    lichen=smooth(2.1,3.8,ash+.68*veins+.28*flecks)
    grit=smooth(1.7,3.1,-pores-.34*ash)
    scratch=scores(rng,n)
    # Water-darkened mineral fields with etched crescents of copper.
    value=.798+.053*veins+.046*ash+.018*strata+.033*fault+.078*flecks
    value-=.127*cracks+.13*grit+.18*scratch
    colour=value[...,None]+lichen[...,None]*np.array([.335,.174,.011])
    colour+=fault[...,None]*[.014,.007,-.009]
    height=(.115*flecks+.18*pores+.27*ash+.26*fault+.223*strata+.53*veins
            -.65*grit-.28*cracks-1.42*scratch)
    rough=.59+.073*ash+.029*veins+.073*flecks+.14*grit-.14*lichen-.153*scratch
    return colour,relief(height),rough


def horn(rng,n=512):
    growth=tile(rng,n,2.5,23)
    grain=tile(rng,n,8.5,.9)
    pore=tile(rng,n,.6)
    chip=smooth(1.97,3.6,grain+.65*pore+.32*growth)
    value=.877+.033*growth+.037*grain+.039*pore-.24*chip
    colour=value[...,None]+chip[...,None]*np.array([.04,-.01,-.035])
    rough=.489+.054*growth+.042*pore+.13*chip
    return colour,relief(.234*grain+.098*pore+.184*growth-.76*chip),rough


def material(asset,name,colour,normal,rough,strength):
    rgb=asset.texture(name+' pigment',colour)
    detail=asset.texture(name+' normal',normal,97)
    wear=asset.texture(name+' roughness',np.stack([np.ones_like(rough),rough,np.zeros_like(rough)],axis=2))
    asset.add('materials',dict(name=name,normalTexture={**detail,'scale':strength},
              pbrMetallicRoughness=dict(baseColorTexture=rgb,metallicFactor=0,roughnessFactor=1,metallicRoughnessTexture=wear)))


def surfaces(asset,solo):
    rng=np.random.default_rng(907)
    material(asset,'Pebbled hide',solo.image(0),solo.image(2),solo.image(1)[:,:,1]*.83,.77)
    material(asset,'Age rings',*horn(rng),.83)
    material(asset,'Glacial slate',*stone(rng),.82)
    # Keep a soft peach through the lining. Only the lowest tissue is hot.
    for i,name in enumerate(['Coral flutes','Thermal sacs','Sclera','Golden iris','Catchlight']):
        mat=dict(name=name,pbrMetallicRoughness=dict(roughnessFactor=[.49,.62,.22,.21,.115][i],metallicFactor=0))
        if i<2:
            y,x=np.mgrid[:256,:512]
            flow=tile(rng,512,3,1)[:256]
            striae=np.sin(2*np.pi*x/512*15+.135*flow+np.sin(.02*y)*.24)
            colour=(.786+.105*striae+.049*flow)[...,None]*[1,.9,.82]
            mat['pbrMetallicRoughness']['baseColorTexture']=asset.texture(name,colour)
            heat=(.38+.141*striae+.041*flow+.28*y/256)[...,None]*[1,.68,.5]
            mat.update(emissiveFactor=[.675,.253,.129] if i==0 else [.82,.43,.134],emissiveTexture=asset.texture(name+' heat',heat))
        if i==3:
            mat.update(emissiveFactor=[.47,.188,.014],emissiveTexture=asset.texture('Iris spokes',solo.image(11),97))
        if i==4:
            mat.update(emissiveFactor=[.75,.71,.67])
        asset.add('materials',mat)


def crevices(parts):
    # Approximate short-range obscurance by sampling a voxelised surface along
    # outward directions. Paint it into the vertices under the overhanging scales.
    points=[]
    for part in parts:
        a,b,c=part.p[part.tri].transpose(1,0,2)
        points.extend((a,(a+b+c)/3,(a+b)/2,(b+c)/2,(c+a)/2))
    voxels=np.zeros((368,175,216),np.float32)
    offset=np.array([172,10,98])
    ijk=(np.vstack(points)*50+offset).round().astype(int)
    voxels[tuple(ijk.T)]=1
    voxels=ndi.gaussian_filter(voxels,.576)*2
    for part in parts[:3]:
        n=part.a['NORMAL']
        p=part.p*50+offset
        blocked=np.zeros(len(p))
        total=np.zeros(len(p))
        for i in range(23):
            y=(i+.5)*2/23-1
            r=np.sqrt(1-y*y)
            d=np.array([np.cos(2.4*i)*r,y,np.sin(2.4*i)*r])
            w=np.maximum(0,(n*d).sum(1)-.157)
            facing=w>0
            surf=p[facing]+.42*n[facing]
            occ=np.zeros(len(surf))
            for a,l in ((1.38,1.),(2.59,.885),(4.65,.795),(7.5,.59)):
                hit=ndi.map_coordinates(voxels,(surf+a*d).T,order=1)
                occ=np.maximum(occ,l*hit.clip(0,1))
            blocked[facing]+=occ*w[facing]
            total+=w
        part.c*=np.clip(1.-.86*blocked/np.maximum(.1,total),.26,1)[:,None]
