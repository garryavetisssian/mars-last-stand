import * as T from 'three';
/** Exact grid triangles/UVs/normals, partitioned solely for main and shadow frustum culling. */
export function terrainTiles(source:T.BufferGeometry,columns:number,tileCells=35){
 const cells=columns-1,result:T.BufferGeometry[]=[];
 for(let z=0;z<cells;z+=tileCells)for(let x=0;x<cells;x+=tileCells){const w=Math.min(tileCells,cells-x),d=Math.min(tileCells,cells-z),g=new T.BufferGeometry();for(const [name,a]of Object.entries(source.attributes)){const values=new Float32Array((w+1)*(d+1)*a.itemSize);for(let j=0;j<=d;j++)for(let i=0;i<=w;i++)for(let k=0;k<a.itemSize;k++)values[((j*(w+1)+i)*a.itemSize)+k]=a.getComponent((z+j)*columns+x+i,k);g.setAttribute(name,new T.BufferAttribute(values,a.itemSize,a.normalized));}const indices=[];for(let j=0;j<d;j++)for(let i=0;i<w;i++){const a=j*(w+1)+i;indices.push(a,a+w+1,a+1,a+1,a+w+1,a+w+2);}g.setIndex(indices);g.computeBoundingSphere();result.push(g);}return result;
}
