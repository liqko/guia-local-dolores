import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import * as io from 'node:fs/promises';
import {join} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import bookTools from '../plataforma/paquete-ciudad.js';
import {createCutCore,createTerritoryCore,createPublisherCore,createHostingCore} from './publicacion-core.mjs';
const deps={io,join,isDeepStrictEqual,bookTools,encodeCity:city=>Buffer.from(city).toString('base64url'),sha256:value=>createHash('sha256').update(value).digest('hex'),gzip:gzipSync,byteLength:value=>Buffer.byteLength(value)};
const cut=createCutCore(deps),territory=createTerritoryCore(deps),hosting=createHostingCore(deps);
const audience='guialocal:publicacion-ciudades';
export async function githubIdentity(read=fetch,observe) {
  const {ACTIONS_ID_TOKEN_REQUEST_URL:url,ACTIONS_ID_TOKEN_REQUEST_TOKEN:token} = process.env;
  if (!url || !token) throw Error('Falta identidad del trabajo de publicación');
  const target = new URL(url);
  if (target.protocol !== 'https:') throw Error('URL de identidad inválida');
  target.searchParams.set('audience',audience);
  const data = await publisher.readJson(read,target,{headers:{Authorization:'Bearer '+token},observe});
  if (typeof data?.value !== 'string') throw Error('Identidad de publicación inválida');
  return data.value;
}


const publisher=createPublisherCore({...deps,...cut,defaultIdentity:githubIdentity});
export const {aplicarCorte,ultimoCorte,ghCityMembership219}=cut;
export const {preparePublicTerritory}=territory;
export const {publicarPaquetes}=publisher;
export const {deployHosting,servingConfig}=hosting;
