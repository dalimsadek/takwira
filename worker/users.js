// Who can log in. This file runs on the server only (it is never sent to the browser).
//
//   username : what they type, lower case
//   role     : 'admin' can change everything; 'player' can only change his own card
//   pid      : his card in the football squad (players/<pid>); his Billard copy is f-<pid>
//   pass     : SHA-256 of 'kora-team-draw:' + password. Make a new one with:
//              node -e "console.log(require('crypto').createHash('sha256').update('kora-team-draw:'+process.argv[1]).digest('hex'))" NEWPASSWORD
//
// Right now every friend's password is his own name (ahmed / ahmed). Change them whenever you like.

export const USERS = [
  { username: 'dali',    role: 'admin',  pid: 'r-dali',    pass: '944e1bd2b2170f50d48965f163a437c8995fc05dd45bfb8dc3541b1b71cd637e' }, // dalidali
  { username: 'ahmed',   role: 'player', pid: 'r-ahmed',   pass: '873adbfeef9a8ea5097fb68d123144989f44b700a264ea97ca6d1fd0f8e8bfec' },
  { username: 'amine',   role: 'player', pid: 'r-amine',   pass: '2f7fac99926aee7b76c0d1750325fd4db88efacd4b25b4a834e64a327d1746c7' },
  { username: 'aziz',    role: 'player', pid: 'r-aziz',    pass: 'c9ca6c0bd2df0ab8209cb93933200b61eec8c58daa0437ffc27faacb254cb7ce' },
  { username: 'bourawi', role: 'player', pid: 'r-bourawi', pass: 'fd487f15ab9c7e0e52096c5e7fc5e1d9db9a7d7908d5c1b027e6444503567bdb' },
  { username: 'jasser',  role: 'player', pid: 'r-jasser',  pass: '09cfe77f83a54e213f8a02c385fbe33ff44a81c4c4d85098046bd27e4d4a1ba1' },
  { username: 'douiri',  role: 'player', pid: 'r-douiri',  pass: '02c132dd91e9b5c0830c1bfc07c8901437ed8ff5fb88f246a6f02a9654da1c61' },
  { username: 'hamda',   role: 'player', pid: 'r-hamda',   pass: '1ca25e0fdc09463bb718034ae46c29c2a491e5e63ff38711edbfc6bce4b4c7c7' },
  { username: 'mounib',  role: 'player', pid: 'r-mounib',  pass: '06ef8589eb3a2ec55032c368231e6cf55377099c67ca2b77abee722c901e359f' },
  { username: 'ibrahim', role: 'player', pid: 'r-ibrahim', pass: 'ca90c2bbe72d5d341e67aa845d5ad12c57eaade200dc16886c8ceb84c9d3ca2a' },
];
