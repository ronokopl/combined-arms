var e=`// Builds one vehicle model per message, { def, key }, and hands the arrays back without copying. With a key the model is stored as well, provided the code is still what the page saw. See models.js.
import { buildModel, keyOf, save } from './models.js';

const writing = [];
onmessage = async ( { data } ) => {

	if ( ! data ) { await Promise.all( writing ); return close(); }
	const { def, key } = data, m = await buildModel( def ); if ( key && ! m.failed && key === await keyOf( def ) ) writing.push( ( await save( def.id, key, m ) ).written );
	postMessage( m, [ ...( m.rest ? [ m.rest.buffer ] : [] ), ...m.lods.flatMap( l => [ l.pos, l.nrm, l.a, l.b, l.c, l.idx, l.at, l.up ].map( x => x.buffer ) ) ] );

};
`;export{e as default};