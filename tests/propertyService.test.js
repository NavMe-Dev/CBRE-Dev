import assert from 'node:assert/strict'
import test from 'node:test'
import {mergeCatalog} from '../src/services/propertyService.js'

test('remote catalogs retain bundled listings and model amenity data',()=>{
  const bundled={
    properties:[{
      id:'three-resource-square',
      amenities:['Ground-floor lobby','Surface parking'],
      amenityTargets:{entry:{point:[1,2,3]},parking:{point:[4,5,6]}}
    }],
    listings:[{id:'local-listing'}],
    listingSnapshot:'bundled snapshot'
  }
  const remote={
    properties:[{id:'three-resource-square',name:'Three Resource Square',amenityTargets:{entry:{label:'Remote lobby'}}}],
    facilities:[]
  }

  const result=mergeCatalog(remote,bundled)

  assert.deepEqual(result.listings,bundled.listings)
  assert.equal(result.listingSnapshot,bundled.listingSnapshot)
  assert.deepEqual(result.properties[0].amenities,bundled.properties[0].amenities)
  assert.deepEqual(result.properties[0].amenityTargets,{
    entry:{label:'Remote lobby'},
    parking:{point:[4,5,6]}
  })
})

test('remote catalog listings and amenity data take precedence when present',()=>{
  const bundled={
    properties:[{id:'property',amenities:['Lobby'],amenityTargets:{lobby:{point:[1,2,3]}}}],
    listings:[{id:'bundled-listing'}],
    listingSnapshot:'bundled snapshot'
  }
  const remote={
    properties:[{id:'property',amenities:['Reception'],amenityTargets:{lobby:{point:[3,2,1]}}}],
    facilities:[],
    listings:[{id:'remote-listing'}],
    listingSnapshot:'remote snapshot'
  }

  const result=mergeCatalog(remote,bundled)

  assert.deepEqual(result.listings,remote.listings)
  assert.equal(result.listingSnapshot,remote.listingSnapshot)
  assert.deepEqual(result.properties[0].amenities,remote.properties[0].amenities)
  assert.deepEqual(result.properties[0].amenityTargets.lobby,remote.properties[0].amenityTargets.lobby)
})

test('older remote catalogs cannot restore Harris Corners Three',()=>{
  const active={id:'three-resource-square'}
  const retired={id:'harris-corners-three'}
  const bundled={properties:[active],listings:[active],facilities:[]}
  const remote={
    properties:[active,retired],
    listings:[active,{id:'harris-sublease',propertyId:retired.id}],
    facilities:[]
  }

  const result=mergeCatalog(remote,bundled)
  assert.deepEqual(result.properties.map(property=>property.id),[active.id])
  assert.deepEqual(result.listings,[active])
  assert.equal(mergeCatalog({...remote,properties:[retired]},bundled),bundled)
})

test('map locations and shared suite locations survive an older remote snapshot',()=>{
  const model={id:'three-resource-square'}
  const site={id:'300-south-tryon-street',mapOnly:true,lat:35.2259,lng:-80.84618}
  const suiteIds=['300-south-tryon-suite-144451','300-south-tryon-suite-144452']
  const bundled={properties:[model,site],listings:suiteIds.map(id=>({id,propertyId:site.id}))}
  const remote={properties:[model],listings:suiteIds.map(id=>({id})),facilities:[]}

  const result=mergeCatalog(remote,bundled)
  assert.deepEqual(result.properties.map(property=>property.id),[model.id,site.id])
  assert.deepEqual(result.listings,bundled.listings)
})
