cd "$(dirname "$0")/.."; mkdir -p pub
python3 - <<'P'
S='./'
s=open(S+'out.html').read(); s=s[s.index('\n')+1:].rstrip(); t='</body></html>'
assert s.endswith(t); s=s[:-len(t)].rstrip(); assert s.endswith(t)
a='<title>Doctor desk</title>'; assert s.count(a)==1
s=s.replace(a,'<title>Doctor desk emergency preview</title>\n<meta name="claude:search" content="Doctor desk prototype with the emergency place: board of patient strips by triage level, Now list, one-tap entry, emergency chart, rota. Sample data.">')
add='<script>/* preview only: open on the emergency board as a doctor who is on the emergency rota */\ntry{ WD.me = "EC"; D.place = "emergency"; if(!location.hash) history.replaceState(null, "", "#today"); route(); }catch(_){}\n</script>\n<script>\n'+open(S+'em/view.js').read()+'</script>\n'
open(S+'pub/doctor-desk-emergency-preview.html','w').write(s[:-len(t)]+add+t+'\n')
P
