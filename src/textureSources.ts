import * as T from 'three';
import type {GLTFLoader,GLTFParser} from 'three/addons/loaders/GLTFLoader.js';
const sources=new Map<string,T.Source>();
export const textureSharing={texturesSeen:0,sourcesShared:0,encodedBytesShared:0,failures:0};
/** Content-address image sources, not texture objects: sampler, UV and color-space state remains independent. */
export async function shareTextureSources(parser:Pick<GLTFParser,'json'|'associations'|'getDependency'>){
 if(!globalThis.crypto?.subtle)return;const hashes=new Map<number,Promise<{key:string;bytes:number}>>();
 for(const [object,reference]of parser.associations){if(!(object as T.Texture).isTexture||reference.textures===undefined)continue;const texture=object as T.Texture,index=parser.json.textures?.[reference.textures]?.source,view=parser.json.images?.[index]?.bufferView;if(view===undefined)continue;textureSharing.texturesSeen++;
  try{let hash=hashes.get(view);if(!hash){hash=parser.getDependency('bufferView',view).then(async(buffer:ArrayBuffer)=>({key:Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buffer))).map(b=>b.toString(16).padStart(2,'0')).join(''),bytes:buffer.byteLength}));hashes.set(view,hash);}const {key,bytes}=await hash,source=sources.get(key);if(source&&texture.source!==source){texture.source=source;texture.needsUpdate=true;textureSharing.sourcesShared++;textureSharing.encodedBytesShared+=bytes;}else if(!source)sources.set(key,texture.source);}catch{textureSharing.failures++;}
 }
}
export function sharedTextures(loader:GLTFLoader){return loader.register(parser=>({name:'MARS_shared_encoded_images',afterRoot:async()=>{await shareTextureSources(parser);}}));}
