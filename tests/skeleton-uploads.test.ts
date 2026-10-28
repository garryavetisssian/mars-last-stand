import test from 'node:test';import assert from 'node:assert/strict';import * as T from 'three';import {installSkeletonUploads} from '../src/skeletonUploads.ts';
test('draw-time skeleton synchronization retains exact matrices without duplicate texture uploads',()=>{
 const bone=new T.Bone(),s=new T.Skeleton([bone]);bone.updateMatrixWorld(true);s.computeBoneTexture();installSkeletonUploads(s);installSkeletonUploads(s);s.update();const first=s.boneTexture!.version;const matrices=Array.from(s.boneMatrices);s.update();s.update();assert.equal(s.boneTexture!.version,first);assert.deepEqual(Array.from(s.boneMatrices),matrices);
 bone.position.set(2,1,-3);bone.rotation.y=.4;bone.updateMatrixWorld(true);s.update();assert.equal(s.boneTexture!.version,first+1);const expected=new T.Matrix4().multiplyMatrices(bone.matrixWorld,s.boneInverses[0]);assert.deepEqual(Array.from(s.boneMatrices.slice(0,16)),Array.from(new Float32Array(expected.elements)));s.update();assert.equal(s.boneTexture!.version,first+1);
 // A renderer-scheduled update may be skipped: the main-draw refresh still picks up a new pose.
 bone.position.x=5;bone.updateMatrixWorld(true);s.update();assert.equal(s.boneTexture!.version,first+2);assert.equal(s.boneMatrices[12],5);
 const old=s.boneTexture;s.computeBoneTexture();s.update();assert.notEqual(s.boneTexture,old);assert.ok(s.boneTexture!.version>0);s.dispose();
});
