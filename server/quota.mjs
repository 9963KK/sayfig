import {DatabaseSync} from 'node:sqlite';
import {createHmac, randomBytes} from 'node:crypto';

// One process and a single atomic reservation per generation, even on disconnect.
export function makeQuota(filename) {
  const db=new DatabaseSync(filename);
  db.exec('CREATE TABLE IF NOT EXISTS usage (day TEXT, visitor TEXT, hits INTEGER, PRIMARY KEY(day,visitor)); CREATE TABLE IF NOT EXISTS secrets (id INTEGER PRIMARY KEY, salt BLOB)');
  db.prepare('INSERT OR IGNORE INTO secrets VALUES (1,?)').run(randomBytes(32));
  const salt=db.prepare('SELECT salt FROM secrets WHERE id=1').get().salt;
  const dayNumber=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'});
  const purge=db.prepare('DELETE FROM usage WHERE day<>?');
  const reserve=db.prepare(`INSERT INTO usage(day,visitor,hits)
    SELECT ?,?,1 WHERE (SELECT coalesce(sum(hits),0) FROM usage WHERE day=?)<100
    ON CONFLICT(day,visitor) DO UPDATE SET hits=hits+1 WHERE hits<10
    RETURNING hits`);
  return (ip,date=new Date())=>{
    const day=dayNumber.format(date);
    const visitor=createHmac('sha256',salt).update(day+'|'+ip).digest('hex');
    purge.run(day);
    return reserve.get(day,visitor,day)?.hits ?? null;
  };
}
