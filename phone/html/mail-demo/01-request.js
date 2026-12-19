// Mail (apps/mail*), kept in memory for the preview. No address to begin
// with, so the first-time screen shows; three mails are waiting in the inbox,
// one from a script with a button (as qb-drugs sends its deliveries).
const DemoMail = {
  me: '',
  domain: 'lsmail.com',
  taken: ['standard', 'jules.martin'],
  mails: [
    { id: 3, from_sim: 0, from_address: 'noreply@lsmail.com', from_name: 'Dealer Bobby', to_sim: 1, to_address: '',
      subject: 'Livraison', body: 'Salut,\n\nJ’ai un colis pour toi.\nAppuie sur le bouton pour avoir l’adresse.',
      button_label: 'Accepter', photos: [], read: false, inbox: true, sent: false, ts: Date.now() / 1000 - 300 },
    { id: 2, from_sim: 0, from_address: 'billing@lscustoms.com', from_name: 'Los Santos Customs', to_sim: 1, to_address: '',
      subject: 'Facture n° 1042', body: 'Réparation carrosserie : 1 250 $\nPeinture : 800 $\n\nTotal : 2 050 $, à régler sous 7 jours.',
      photos: [], read: false, inbox: true, sent: false, ts: Date.now() / 1000 - 1800 },
    { id: 1, from_sim: 7, from_address: 'jules.martin@lsmail.com', from_name: '', from_contact: 'Jules', to_sim: 1, to_address: '',
      subject: 'Rendez-vous demain', body: 'Salut,\n\nOn se retrouve au garage de Benny vers 14 h ?\nJe t’envoie la photo de la voiture.\n\nJules',
      photos: [], read: true, inbox: true, sent: false, ts: Date.now() / 1000 - 26 * 3600 }
  ]
};

function demoMailBadge() {
  return DemoMail.mails.filter(mail => mail.inbox && !mail.read).length;
}

function demoMail(action, payload) {
  const mail = DemoMail.mails.find(item => item.id === Number(payload.id));
  if (action === 'mail:me') return { ok: true, data: { address: DemoMail.me || undefined, domain: DemoMail.domain } };
  if (action === 'mail:create') {
    const name = String(payload.name || '').toLowerCase();
    if (!/^[a-z0-9][a-z0-9._-]{1,22}[a-z0-9]$/.test(name) || name.includes('..')) return { ok: false, error: t('mail.error.badName') };
    if (DemoMail.taken.includes(name)) return { ok: false, error: t('mail.error.taken') };
    DemoMail.me = `${name}@${DemoMail.domain}`;
    DemoMail.mails.forEach(item => { item.to_address = DemoMail.me; });
    return { ok: true, data: { address: DemoMail.me } };
  }
  if (action === 'mail:list') {
    const sent = payload.box === 'sent';
    return { ok: true, data: DemoMail.mails.filter(item => (sent ? item.sent : item.inbox)).sort((a, b) => b.id - a.id)
      .map(item => ({ ...item, excerpt: item.body.slice(0, 140), photos: item.photos.length, read: sent || item.read })) };
  }
  if (action === 'mail:get') {
    if (!mail) return { ok: false, error: t('mail.error.gone') };
    if (mail.inbox) mail.read = true;
    return { ok: true, data: { ...mail, photos: mail.photos.map(photo => ({ id: photo.id, thumb: photo.thumb })) } };
  }
  if (action === 'mail:button') {
    if (!mail || !mail.button_label) return { ok: false, error: t('mail.error.buttonGone') };
    delete mail.button_label;
    return { ok: true, data: {} };
  }
  if (action === 'mail:photo') {
    const photo = DemoMail.mails.flatMap(item => item.photos).find(item => item.id === Number(payload.id));
    return photo ? { ok: true, data: { id: photo.id, image: photo.image } } : { ok: false, error: t('gallery.error.notFound') };
  }
  if (action === 'mail:delete' && mail) {
    mail[payload.box === 'sent' ? 'sent' : 'inbox'] = false;
    if (!mail.inbox && !mail.sent) DemoMail.mails.splice(DemoMail.mails.indexOf(mail), 1);
  }
  if (action === 'mail:send') {
    const to = String(payload.to || '').toLowerCase().trim();
    if (!/^[a-z0-9._-]+@[a-z0-9-]+\.[a-z0-9.-]+$/.test(to)) return { ok: false, error: t('mail.error.badAddress') };
    if (!DemoMail.taken.includes(to.split('@')[0]) && to !== DemoMail.me) return { ok: false, error: t('mail.error.unknown', { address: to }) };
    const photos = (payload.gallery_ids || []).map(id => demoState.gallery.find(shot => shot.id === id)).filter(Boolean)
      .map((shot, index) => ({ id: Date.now() + index, thumb: shot.thumb_data || shot.image_data, image: shot.image_data }));
    const self = to === DemoMail.me;
    DemoMail.mails.push({ id: Date.now(), from_sim: 1, from_address: DemoMail.me, from_name: '', to_sim: self ? 1 : 9, to_address: to,
      subject: String(payload.subject || ''), body: String(payload.body || ''), photos, read: false, inbox: self, sent: true, ts: Date.now() / 1000 });
    return { ok: true, data: { id: Date.now() } };
  }
  return { ok: true, data: {} };
}
