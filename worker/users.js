// Who can log in. This file runs on the server only (it is never sent to the browser).
//
//   username : what they type, lower case
//   role     : 'admin' can change everything; 'player' can only change his own card
//   pid      : his card in the football squad (players/<pid>); his Billard copy is f-<pid>
//   pass     : SHA-256 of 'kora-team-draw:' + password. Make a new one with:
//              node -e "console.log(require('crypto').createHash('sha256').update('kora-team-draw:'+process.argv[1]).digest('hex'))" NEWPASSWORD
//
// Friends' passwords: his name + one digit (list in README.md). Change one with: node worker/set-password.mjs <user> <password>

export const USERS = [
  { username: 'dali',    role: 'admin',  pid: 'r-dali',    pass: '944e1bd2b2170f50d48965f163a437c8995fc05dd45bfb8dc3541b1b71cd637e' }, // dalidali
  { username: 'ahmed',   role: 'player', pid: 'r-ahmed',   pass: '7cfd773777be53060e406ea146e503036ea458c793e9f8213affbed85ac56e0d' },
  { username: 'amine',   role: 'player', pid: 'r-amine',   pass: '0e939ff8e00f1e2ece97922a4bd7bae728e500e0b37353708c228cadf0b6cb65' },
  { username: 'aziz',    role: 'player', pid: 'r-aziz',    pass: 'f0cbf0cab5df0939eefc17e5365383cd5c4b160ab40addb79403a57f8253b9f2' },
  { username: 'bourawi', role: 'player', pid: 'r-bourawi', pass: '3e6d5c881148e4cb9eb81015b366b0e208ad59773ec7633f908c0d9a96e6fb73' },
  { username: 'jasser',  role: 'player', pid: 'r-jasser',  pass: 'd785b8ab2003830f57419ecbdc872043b98510fc313e8107180e5e7816c1aded' },
  { username: 'douiri',  role: 'player', pid: 'r-douiri',  pass: '9492e4c0fa2e2935861be14efa2c005bb1516cbeccb54e6875730f3b38a1ed9d' },
  { username: 'hamda',   role: 'player', pid: 'r-hamda',   pass: '6cce6fb012ae7fe3d0340bc8c42c1496f96fa6b8a4dd1ccdd9c0b683493dc05f' },
  { username: 'mounib',  role: 'player', pid: 'r-mounib',  pass: '2eb1b7773e68f85cd6691d3b0e566abf1d79fdb26388371d24e238bd80176dba' },
  { username: 'ibrahim', role: 'player', pid: 'r-ibrahim', pass: '6385287fdfe1faa4aa04dd186694df39ffd292cf65be8d6b93b42b09158b4cdd' },
  { username: 'daniel',  role: 'player', pid: 'r-daniel',  pass: '1800a1753342e1f9e647ed32f935d79743a468468f4967963e7edb3e86812944' },
  { username: 'skander', role: 'player', pid: 'r-skander', pass: '08d1ceeb2fc06577f5fc19831fac8e63f30c076e1d5f5ef1295a3928ffb57fc6' },
  { username: 'radhi',   role: 'player', pid: 'r-radhi',   pass: 'f87153cc3f6d6cebba0712e3b392e11570602c37de2f2b82751b849bd973b5b5' },
  { username: 'bmohamed', role: 'player', pid: 'r-bmohamed', pass: 'da328fda068b3437e4125bf22eaf96bfb210851b97f8484d3db3fa6bb66723b8' },
];
