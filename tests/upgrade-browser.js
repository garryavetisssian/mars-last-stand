// Run in Chrome with: (await import('/tests/upgrade-browser.js')).runUpgradeRegression()
export function runUpgradeRegression() {
  const q = window.marsQA;
  const results = [];
  const assert = (condition, message) => { if (!condition) throw new Error(message); };
  const test = (name, fn) => { try { fn(); results.push({name, passed:true}); } catch(error) { results.push({name, passed:false, error:error.message}); } };
  const complete = () => { q.start(); q.step(4.1); q.setFire(true); q.killAll(); q.step(.01); };
  const release = () => window.dispatchEvent(new MouseEvent('mouseup', {button:0, bubbles:true}));
  const click = el => { assert(el, 'Expected upgrade control'); el.dispatchEvent(new MouseEvent('mousedown',{button:0,bubbles:true})); el.dispatchEvent(new MouseEvent('mouseup',{button:0,bubbles:true})); el.dispatchEvent(new MouseEvent('click',{button:0,bubbles:true,detail:1})); };
  test('held fire ends in a non-interactive completion transition', () => {
    complete(); const a=q.get(); assert(a.state==='WAVE_COMPLETE','Expected WAVE_COMPLETE; got '+a.state);
    assert(document.querySelectorAll('.card').length===0,'Cards appeared during completion');
    q.step(1.4); assert(q.get().state==='WAVE_COMPLETE','Transition ended before 1.5 seconds');
    assert(q.get().ammo===a.ammo,'Held fire spent ammunition after combat');
  });
  test('carried combat release cannot select a card', () => {
    complete(); q.step(1.9); const card=document.getElementById('up0');
    card?.dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1}));
    assert(q.get().wave===1,'Carried click started next wave');
    assert(document.getElementById('confirm-upgrade')?.disabled,'Confirm must remain disabled with no deliberate selection');
    release();
  });
  test('preview, selection, confirmation and next-wave application are separate', () => {
    complete(); release(); q.step(1.9); const before=q.get();
    assert(document.querySelectorAll('.card').length===3,'Expected three distinct cards');
    assert(document.querySelectorAll('.card[aria-pressed="true"]').length===0,'A card was selected automatically');
    const card=document.getElementById('up0'); click(card);
    assert(q.get().wave===1,'Selecting a card advanced the wave');
    assert(q.get().state==='UPGRADE_SELECTION','Expected selection state');
    assert(JSON.stringify(q.get().stats)===JSON.stringify(before.stats),'Selection changed actual gameplay stats');
    assert(document.querySelectorAll('.card[aria-pressed="true"]').length===1,'Selected card not highlighted');
    const confirm=document.getElementById('confirm-upgrade');click(confirm);
    const applied=q.get();assert(applied.state==='UPGRADE_APPLYING','No installation feedback state');
    assert(applied.wave===1,'Confirmation skipped installation feedback');
    assert(JSON.stringify(applied.stats)!==JSON.stringify(before.stats),'Confirmed upgrade did not change gameplay');
    confirm.click();assert(JSON.stringify(q.get().stats)===JSON.stringify(applied.stats),'Double confirmation applied twice');
    q.step(1.3);assert(q.get().wave===2 && q.get().state==='WAVE_PREPARATION','Next wave failed after installation');
    q.step(4.1);assert(q.get().state==='COMBAT','Next wave failed to enter combat');
    assert(q.get().ammo===applied.ammo,'Held fire resumed without a new press');
  });
  q.start();
  return {passed:results.filter(r=>r.passed).length,total:results.length,results};
}
