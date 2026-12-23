"""Seeded waxy cuticle, split fibres and translucent vascular membrane."""
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, zoom, map_coordinates
from scipy.spatial import cKDTree
from bloom_glb import maps, material, col, smooth, unit, mix


def rgb(v):
    return Image.fromarray(np.uint8(np.clip(v, 0, 255)))


def noise(rng, shape, step):
    small = np.maximum(2, np.rint(np.array(shape) / step).astype(int))
    return zoom(rng.normal(size=small), np.array(shape)/small, order=1, mode='reflect')


def cuticle():
    rng = np.random.default_rng(6928)
    shape = 1024, 1536
    y, x = np.indices(shape, float)
    warp = noise(rng, shape, [172,160])*3.6 + noise(rng, shape, [50,70])*.8
    fx = x+warp+noise(rng, shape, 2)*.18
    def fibres(h, w):
        n = noise(rng, shape, [h,w])
        return map_coordinates(n, (y,fx), order=1, mode='reflect')
    furrows = np.cos(fx*.305+.5*noise(rng, shape, 168))
    ridges = smooth(.76, 1, furrows)
    fibre = .5*fibres(50,1.3)+.35*fibres(275,5)+.28*fibres(9,1.8)
    pores = rng.normal(size=shape)
    patina = noise(rng,shape,34)+.5*noise(rng,shape,14)
    base = 202 + 34*fibre + 24*ridges + 11*patina + 11*pores
    color = col(base)*[1.,1.,.992] + col(fibres(350,55))*[4,0,-13]
    height = .22*fibre + .62*ridges + .055*pores
    # Narrow gouges expose dry russet fibres. Reserve the right third
    # for the protected scales and the much younger jaw blades.
    damaged = 1 - smooth(946,995,x)
    flecks = smooth(1.16,1.59,noise(rng,shape,[5.,2.])+.28*pores)*damaged
    color = mix(color, [255,227,135], flecks)
    height -= .82*flecks
    for _ in range(19):
        cx, cy = rng.uniform(8,941), rng.uniform(30,994)
        length = rng.uniform(9,58)
        width = rng.uniform(1,5.8)
        sy = slice(max(0,int(cy-length-8)),int(cy+length+8))
        sx = slice(max(0,int(cx-26)),int(cx+27))
        ix = sy, sx
        t = (y[ix]-cy)/length
        u = (fx[ix]-cx + np.sin(t*4)*1.4 + t*rng.uniform(-7,7))/width
        d = np.sqrt(t*t+u*u)+.12*fibre[ix]+.05*pores[ix]
        outer, core = smooth(1.26,.96,d), smooth(.92,.67,d)
        color[ix] = mix(color[ix], [255,202,119], outer)
        color[ix] = mix(color[ix], col(159+45*fibre[ix])*[1.2,.73,.53], core)
        height[ix] += 1.65*outer-4*core
    dv, du = np.gradient(gaussian_filter(height,.5))
    n = unit(np.stack([-2*du,-2*dv,np.ones_like(du)], -1))
    maps['Weathered fibres'] = rgb(color).resize((2048,1024),Image.Resampling.BICUBIC)
    maps['Raised veins'] = rgb(127.5+127.5*n).resize((2048,1024),Image.Resampling.BICUBIC)


def vascular_tissue():
    rng = np.random.default_rng(8364)
    shape = 512, 1024
    y, x = np.indices(shape, float)
    # A flow from the petiole to the two rim rails bends the small
    # polygonal cells into a branching fan along the length of the pouch.
    d = (y-255.5)/256
    fx = x*.63 - 110*d*d + 6*noise(rng,shape,50) + .9*noise(rng,shape,9)
    fy = y + 22*d*np.sin(x/143) + 4*noise(rng,shape,32) + .62*noise(rng,shape,7)
    def cells(step, width):
        pts = rng.uniform([-220,-90],[760,590], size=(int(680*980/(step**2)),2))
        dist, _ = cKDTree(pts).query(np.stack([fx,fy],-1),k=2)
        return smooth(width,0,dist[...,1]-dist[...,0])
    fine = cells(12,1.5)
    net = cells(28,2.1)
    main = Image.new('L', (shape[1],shape[0]))
    draw = ImageDraw.Draw(main)
    for side in (-1,1):
        for root, angle in ((0,1.9),(140,2.2),(320,2.45),(540,2.65)):
            t = np.linspace(0,1,160)
            px = root+np.power(t,.82)*(1000-root)+3*np.sin(t*14)
            py = 256+side*(265*t**angle+root*.098+3*np.sin(t*13+root))
            for i in range(1,len(t)):
                draw.line((px[i-1],py[i-1],px[i],py[i]), fill=255, width=round(4.5-3*t[i]))
            for i in range(17,145,13):
                length = rng.uniform(55,164)
                branch = np.column_stack((px[i]+t*length,py[i]+side*(t**1.4*length*.8+2*np.sin(t*10))))
                draw.line(list(map(tuple, branch)),fill=222,width=2)
    main = map_coordinates(np.asarray(main,float)/255,(y+1.6*noise(rng,shape,16),x),order=1,mode='nearest')
    main = gaussian_filter(main,.7)
    grain = noise(rng,shape,[3,7]) + rng.normal(size=shape)*.43
    pigment = col(gaussian_filter(fine*.31+net*.54+main,.39))
    light = 1 - .30*np.abs(d)**6 - .56*smooth(395,132,x) - .17*smooth(864,1024,x)
    base = col(light)*[260,164,50]+col(noise(rng,shape,36))*[3,9,6]+col(grain)*[3,5,3]
    maps['Honeycomb'] = rgb(base - pigment*[92,99,29])
    dv, du = np.gradient(gaussian_filter(pigment[...,0],1.2))
    maps['Vascular relief'] = rgb(127.5+127.5*unit(np.stack([-3*du,-3*dv,np.ones_like(du)], -1)))


def finishes():
    cuticle()
    vascular_tissue()
    material('Armour', .42, 'Weathered fibres', 'Raised veins', .85)
    material('Florets', .43, 'Weathered fibres', 'Raised veins', .41, glow=[.058,.031,.003])
    material('Bill', .39, 'Weathered fibres', 'Raised veins', .69)
    material('Pouch', .47, 'Honeycomb', 'Vascular relief', .51, glow=[.57,.35,.13], both=True)
    material('Dew', .098, glow=[.035,.051,.056])
