"""Build the LearnVerse item banks from the vocabulary CSV.

Usage (from the learnverse/ folder):
  python scripts/build_item_bank.py --csv data/source/learnverse_combined_dataset_1314.csv \
      --old-dir data/source --out-dir data/draft

Reads  <old-dir>/grade2_item_bank.jsonl and grade3_item_bank.jsonl (the ORIGINAL banks).
Writes <out-dir>/grade2_item_bank_combined.jsonl, grade3_item_bank_combined.jsonl, difficulty_map.csv.
The original lines are copied first, unchanged. New vocabulary items (ids G2-V-..., G3-V-...) follow.
Difficulty rules: see docs/GAMES_SPEC.md. Needs: pip install pandas
"""
import argparse,os,json,random,re,statistics as S,collections as C,pandas as pd
ap=argparse.ArgumentParser(); ap.add_argument('--csv',required=True); ap.add_argument('--old-dir',default='data/source'); ap.add_argument('--out-dir',default='data/draft')
A=ap.parse_args(); os.makedirs(A.out_dir,exist_ok=True)
random.seed(7)
df=pd.read_csv(A.csv)
TIERS=['beginner','intermediate','advanced']; DIFFS=['easy','medium','hard']
def misspell(w,k=2):
    c=set()
    for i in range(1,len(w)-1):
        if w[i]!=w[i+1]: c.add(w[:i]+w[i+1]+w[i]+w[i+2:])
    for i in range(1,len(w)): c.add(w[:i]+w[i+1:])
    for i in range(1,len(w)): c.add(w[:i]+w[i]+w[i:])
    for i,ch in enumerate(w):
        if ch in 'aeiou' and i>0:
            for v in 'aeiou':
                if v!=ch: c.add(w[:i]+v+w[i+1:])
    c.discard(w); c=sorted(c); random.shuffle(c); return c[:k]
out={}
def spellbonus(w):
    b=0.0
    b+=1.0*len(re.findall(r'sh|ch|th|ck|ng|wh|ph',w))
    b+=1.0*len(re.findall(r'ai|ay|ea|ee|oa|oo|ow|ou|oy|oi|ie|igh',w))
    b+=0.5*len(re.findall(r'(.)\1',w))
    b+=0.5*bool(re.search(r'[aeiou][^aeiou]e$',w))
    b+=0.5*bool(re.match(r'^(bl|br|cl|cr|dr|fl|fr|gl|gr|pl|pr|sc|sk|sl|sm|sn|sp|st|sw|tr|str|spr|scr)',w))
    return b
for g in (2,3):
    old=[json.loads(l) for l in open(os.path.join(A.old_dir,f'grade{g}_item_bank.jsonl'))]
    wmed=C.defaultdict(list); feat={}
    for x in old:
        wmed[(x['type'],x['tier'],x['difficulty'])].append(x['weight']); feat.setdefault((x['type'],x['difficulty']),x['features'])
    wmed={k:round(S.median(v),1) for k,v in wmed.items()}
    d=df[df.Grade_Level==f'Grade {g}']
    items=[]
    for r in d.itertuples():
        w=r.Target_Word.strip(); wl=w.lower(); sent=r.Sentence.strip(); n=len(sent.split()); topic=r.Topic
        base=dict(grade=g,skill=f'Topic vocabulary: {topic}',textbook_ref='YLE Starters word list' if g==2 else 'YLE Movers word list',source='yle_vocab',topic=topic,source_id=int(r.ID))
        if w.isalpha() and w.islower() and len(w)>=3:
            tok=list(wl)
            for _ in range(20):
                random.shuffle(tok)
                if ''.join(tok)!=wl: break
            items.append((len(w)+spellbonus(wl),'spell',dict(base,type='spell',stem='Listen to the word. Tap the letters to spell it.',tokens=tok,answer=wl,tts_prompt=wl),r.ID,wl,sent))
            m=re.search(r'\b'+re.escape(wl)+r'\b',sent,flags=re.I)
            if m:
                stem=sent[:m.start()]+'___'+sent[m.end():]; mis=misspell(wl)
                if len(mis)==2:
                    ch=[wl]+mis; random.shuffle(ch)
                    items.append((len(w)+0.5*n,'mcq',dict(base,type='mcq',stem=stem,choices=ch,answer=wl,tts_prompt=stem),r.ID,wl,sent))
        words=sent.split()
        if 5<=len(words)<=12:
            tok=words[:]
            for _ in range(20):
                random.shuffle(tok)
                if tok!=words: break
            items.append((n+0.3*sum(len(x) for x in words)/n,'order',dict(base,type='order',stem='Tap the words in the right order to make a sentence.',tokens=tok,answer=sent,tts_prompt='Tap the words in the right order to make a sentence.'),r.ID,wl,sent))
    new=[]
    for t in ('spell','mcq','order'):
        L=sorted([i for i in items if i[1]==t],key=lambda i:(i[0],i[3]))
        N=len(L)
        for k,(sc,_,it,rid,wl,sent) in enumerate(L):
            ti=min(2,k*3//N); a,b=ti*N//3,(ti+1)*N//3; pos=(k-a)/(b-a)
            lv=min(9,int(pos*10)); a2=a+lv*(b-a)//10; b2=a+(lv+1)*(b-a)//10; p2=(k-a2)/max(1,(b2-a2)); di=min(2,int(p2*3))
            tier,diff=TIERS[ti],DIFFS[di]
            it['id']=f'G{g}-V-{rid:04d}-{t[0].upper()}'; it['tier']=tier; it['level']=lv+1; it['difficulty']=diff
            size={'spell':len(wl)*0.05,'order':0.0625*len(sent.split()),'mcq':0.05*len(it['stem'].split())}[t]
            f={'task':{'spell':0.6,'order':0.65,'mcq':0.3}[t],'skill':round(0.1+0.08*lv,2),'intrinsic':{'easy':0.2,'medium':0.5,'hard':0.8}[diff],'text_load':round(min(1.0,size),2),'steps':0.2}
            it['features']=f; it['weight']=round(25*f['task']+20*f['skill']+25*f['intrinsic']+15*f['text_load']+15*f['steps'],1)
            first=wl[0]; nm=len(wl)
            if t=='order': fw=sent.split()[:2]
            topicnote=f'This word is about {it["topic"].lower()}.'
            if g==2:
                hear={'spell':'Say it slowly: '+' - '.join(wl),'mcq':it['stem'].replace('___','blank')+' '+', '.join(it.get('choices',[])),'order':it['stem']}[t]
                star={'spell':{'first_letter':first},'mcq':{'cross_out':[c for c in it.get('choices',[]) if c!=wl][:1]},'order':{'first_word':sent.split()[0]}}[t]
                it['hints']={'hear_it':{'cost':3,'tts':hear},'reading_note':{'cost':5,'text':topicnote},'star_clue':dict(star,cost=7)}
            else:
                rem=f'Topic words help you read and write about {it["topic"].lower()}.'
                rid_=f'It starts with "{first}" and has {nm} letters.' if t!='order' else f'It starts with "{sent.split()[0]}" and has {len(sent.split())} words.'
                wb={'spell':lambda:{'first_two_letters':wl[:2]},'mcq':lambda:{'choices':sorted([wl,[c for c in it.get('choices',[]) if c!=wl][0]])},'order':lambda:{'first_two_words':fw}}[t]()
                it['hints']={'skill_reminder':{'cost':3,'text':rem},'clue_riddle':{'cost':5,'text':rid_},'word_bank':dict(wb,cost=7)}
            new.append(it)
    # Advanced tier: pair cloze items into two-step combos, like the existing Advanced bank
    keep=[];grp=C.defaultdict(list)
    for it in new:
        (grp[(it['level'],it['difficulty'])].append(it) if (it['type']=='mcq' and it['tier']=='advanced') else keep.append(it))
    for (lv,diff),L in sorted(grp.items()):
        L.sort(key=lambda i:i['id'])
        for k in range(0,len(L)-1,2):
            a,b=L[k],L[k+1]
            parts=[{'stem':x['stem'],'choices':x['choices'],'answer':x['answer']} for x in (a,b)]
            wds=sum(len(x['stem'].split()) for x in (a,b))
            f={'task':0.75,'skill':round(0.1+0.08*(lv-1),2),'intrinsic':{'easy':0.2,'medium':0.5,'hard':0.8}[diff],'text_load':round(min(1.0,wds/24),2),'steps':0.8}
            wt=round(25*f['task']+20*f['skill']+25*f['intrinsic']+15*f['text_load']+15*f['steps'],1)
            if g==2:
                hints={'hear_it':{'cost':3,'tts':a['stem'].replace('___','blank')+' Then '+b['stem'].replace('___','blank')},'reading_note':{'cost':5,'text':'These words come from the topics '+a['topic'].lower()+' and '+b['topic'].lower()+'.'},'star_clue':{'cross_out_parts':[[c for c in p['choices'] if c!=p['answer']][:1] for p in parts],'cost':7}}
            else:
                hints={'skill_reminder':{'cost':3,'text':'Read each sentence and spell the missing word. Topics: '+a['topic'].lower()+' and '+b['topic'].lower()+'.'},'clue_riddle':{'cost':5,'parts':[f'It starts with "{p["answer"][0]}" and has {len(p["answer"])} letters.' for p in parts]},'word_bank':{'cost':7,'parts':[sorted([p['answer'],[c for c in p['choices'] if c!=p['answer']][0]]) for p in parts]}}
            keep.append(dict(grade=g,tier='advanced',level=lv,difficulty=diff,skill='Topic vocabulary: '+a['topic']+' + '+b['topic'],textbook_ref=a['textbook_ref'],type='combo',stem='Two-step challenge: answer BOTH parts.',parts=parts,answer=a['answer']+' + '+b['answer'],weight=wt,features=f,tts_prompt=parts[0]['stem']+' Then '+parts[1]['stem'],hints=hints,source='yle_vocab',topic=a['topic'],source_id=a['source_id'],id=f"G{g}-V-{a['source_id']:04d}-{b['source_id']:04d}-C"))
        if len(L)%2: keep.append(L[-1])
    new=keep
    order=['id','grade','tier','level','difficulty','skill','textbook_ref','type','stem','choices','tokens','parts','answer','weight','features','tts_prompt','hints','source','topic','source_id']
    with open(os.path.join(A.out_dir,f'grade{g}_item_bank_combined.jsonl'),'w') as f:
        for l in open(os.path.join(A.old_dir,f'grade{g}_item_bank.jsonl')): f.write(l if l.endswith('\n') else l+'\n')
        for it in new: f.write(json.dumps({k:it[k] for k in order if k in it},ensure_ascii=False)+'\n')
    ids=[json.loads(l)['id'] for l in open(os.path.join(A.out_dir,f'grade{g}_item_bank_combined.jsonl'))]
    cnt=C.Counter((i['tier'],i['difficulty']) for i in new); per=C.Counter((i['tier'],i['level'],i['type']) for i in new)
    import csv
    allrows=[(x,'old') for x in old]+[(x,'new') for x in new]
    agg=C.defaultdict(list)
    for x,src in allrows: agg[(g,x['tier'],x['level'],x['difficulty'],x['type'],src)].append(x['weight'])
    mode='w' if g==2 else 'a'
    with open(os.path.join(A.out_dir,'difficulty_map.csv'),mode,newline='') as fh:
        wr=csv.writer(fh)
        if g==2: wr.writerow(['grade','tier','level','difficulty','type','source','count','median_weight','min_weight','max_weight'])
        for k,v in sorted(agg.items(),key=lambda kv:(kv[0][1] and TIERS.index(kv[0][1]),kv[0][2],DIFFS.index(kv[0][3]),kv[0][4],kv[0][5])): wr.writerow([*k,len(v),round(S.median(v),1),min(v),max(v)])
    ob=C.defaultdict(list); nb=C.defaultdict(list)
    for x in old: ob[(x['tier'],x['difficulty'])].append(x['weight'])
    for x in new: nb[(x['tier'],x['difficulty'])].append(x['weight'])
    print(f'  median weight old/new by tier-diff G{g}:',{f'{t[:3]}-{d[:1]}':(round(S.median(ob[(t,d)]),1),round(S.median(nb[(t,d)]),1)) for t in TIERS for d in DIFFS})
    cells=C.Counter((x['tier'],x['level'],x['difficulty']) for x in new); print('  empty new cells',270-len(cells),'| min items per cell',min(cells.values()))
    print(f'G{g}: old {len(old)} + new {len(new)} = {len(ids)} | unique ids {len(set(ids))==len(ids)} | types {dict(C.Counter(i["type"] for i in new))}')
    print('  per tier',dict(C.Counter(i['tier'] for i in new)),'| per level per type min/max',min(per.values()),max(per.values()))
    print('  stems unique new',len(set(i['stem'] for i in new)),'/',len(new))
    print('  sample',json.dumps({k:v for k,v in new[3].items() if k in('id','tier','level','difficulty','type','stem','choices','answer')},ensure_ascii=False))
    print('  sample',json.dumps({k:v for k,v in new[len(new)//2+4].items() if k in('id','tier','level','difficulty','type','stem','choices','tokens','answer')},ensure_ascii=False))
