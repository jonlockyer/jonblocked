// Original arrangements created for Jonblocked DJ. Track music and built-in effects are released under CC0 1.0.
export const tracks=[
  {title:"Midnight Current",genre:"Deep house",bpm:122,root:45,prog:[0,3,7,5],riff:[0,7,10,7,3,7,12,10],kind:"deep",hue:"#53e5ca"},
  {title:"Glass District",genre:"Tech house",bpm:126,root:43,prog:[0,0,3,5],riff:[0,0,7,10,7,3,5,7],kind:"tech",hue:"#ff7a89"},
  {title:"Sunroom",genre:"Piano house",bpm:124,root:46,prog:[0,5,3,7],riff:[0,4,7,12,9,7,4,2],kind:"piano",hue:"#ffcd76",major:true},
  {title:"Chrome Coast",genre:"Progressive house",bpm:128,root:44,prog:[0,8,3,10],riff:[0,7,12,15,10,7,3,5],kind:"progressive",hue:"#a7a0ff"},
  {title:"Low Voltage",genre:"Bass house",bpm:128,root:41,prog:[0,0,6,5],riff:[0,3,0,10,7,0,6,5],kind:"bass",hue:"#e0e982"},
  {title:"Night Tram",genre:"Garage house",bpm:132,root:46,prog:[0,3,10,5],riff:[0,3,7,14,10,7,2,3],kind:"garage",hue:"#70b9ff",swing:.21},
  {title:"Soft Focus",genre:"Organic house",bpm:118,root:48,prog:[0,5,7,4],riff:[0,2,7,9,11,7,4,2],kind:"organic",hue:"#a5e8a7",major:true,swing:.12},
  {title:"Redline Signal",genre:"Festival EDM",bpm:132,root:45,prog:[0,8,10,5],riff:[0,7,12,7,15,12,10,7],kind:"festival",hue:"#ff996f"},
  {title:"Skyframe",genre:"Trance",bpm:138,root:47,prog:[0,7,3,5],riff:[0,12,7,15,3,10,7,17],kind:"trance",hue:"#9ae4fb"},
  {title:"Orbit Rush",genre:"Electro house",bpm:130,root:42,prog:[0,3,0,6],riff:[0,0,12,7,6,3,7,10],kind:"electro",hue:"#f697d6"},
  {title:"Halcyon Drive",genre:"Future house",bpm:126,root:48,prog:[0,5,3,7],riff:[0,7,14,9,4,7,12,4],kind:"future",hue:"#8fe3af",major:true},
  {title:"Blue Hour Relay",genre:"Melodic techno",bpm:134,root:43,prog:[0,10,7,3],riff:[0,7,3,14,7,15,10,12],kind:"techno",hue:"#bcabfe"},
  {title:"Electrodoodle",genre:"Electro",bpm:120,file:"electrodoodle",artist:"Kevin MacLeod",hue:"#83e4d8"},
  {title:"Club Diver",genre:"Euro club",bpm:140,file:"club-diver",artist:"Kevin MacLeod",hue:"#b1a6ff"},
  {title:"EDM Detection Mode",genre:"EDM",bpm:128,file:"edm-detection-mode",artist:"Kevin MacLeod",hue:"#ffa47e"},
  {title:"The Lift",genre:"Trance",bpm:133,file:"the-lift",artist:"Kevin MacLeod",hue:"#a1d4ff"},
];
export const stepsPerBar=16, totalSteps=16*stepsPerBar;
export const recordCues=["Cue 1","Cue 2","Cue 3","Cue 4"];
export const sections=["Intro","Groove","Break","Drop"];
export const stems=["Drums","Bass","Chords","Lead"];
export const effects=["Air horn","Noise rise","Clap roll","Sub drop"];
export const drills=[
  {title:"First blend",description:"Play both decks, sync Deck B to A, then move the crossfader from A through the middle to B.",tracks:[0,1],kind:"blend"},
  {title:"Bass swap",description:"Play both decks. Mute Deck B’s bass, bring the fader to the middle, then switch the bass from A to B.",tracks:[4,9],kind:"bass"},
  {title:"Drop on cue",description:"Play Deck A, queue its Drop cue, then trigger a performance pad while the Drop is playing.",tracks:[7,8],kind:"cue"},
  {title:"Mix in the loop",description:"Play both decks, sync B, engage its 4-bar loop and hold a centered blend for four beats.",tracks:[5,6],kind:"loop"},
];
export const mod=(n,m)=>((n%m)+m)%m;
