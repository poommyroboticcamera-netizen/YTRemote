import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
export function database(){
 const db=new DatabaseSync(':memory:')
 db.exec(readFileSync('drizzle/0000_rooms.sql','utf8'))
 db.exec(readFileSync('drizzle/0001_screen_pairs.sql','utf8'))
 return {prepare(sql){
  const s=db.prepare(sql)
  return {bind(...args){return {
   first:()=>s.get(...args),run:()=>({meta:s.run(...args)}),all:()=>({results:s.all(...args)})
  }}}
 },batch:items=>items.map(i=>i.run())}
}
