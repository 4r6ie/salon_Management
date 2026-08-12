import fs from 'node:fs/promises'; import path from 'node:path'; import mysql from 'mysql2/promise'; import '../config/env.js';
const type=process.argv[2]; if (!['migration','seed'].includes(type)) throw new Error('Use: npm run migrate | npm run seed');
const folder=type === 'migration' ? 'migrations' : 'seeds'; const files=(await fs.readdir(path.join('database',folder))).filter(x=>x.endsWith('.sql')).sort();
const c=await mysql.createConnection({host:process.env.DB_HOST,port:Number(process.env.DB_PORT||3306),user:process.env.DB_USER,password:process.env.DB_PASSWORD,database:process.env.DB_NAME,multipleStatements:true}); for(const f of files){ await c.query(await fs.readFile(path.join('database',folder,f),'utf8')); console.log(`Applied ${f}`); } await c.end();
