'use strict';

// The issue form never reads the journal, inventory, photos or backup data.
const IssueReport = (() => {
  const tracker = 'https://github.com/DimaTheMongol/patient-hunter/issues';
  const areas = ['Home', 'Workbench', 'Collection', 'Paint rack', 'Settings & backup', 'Other'];
  const key = 'ph-issue-draft-v1';
  let memory;
  function read() {
    if (memory) return memory;
    try { return JSON.parse(sessionStorage.getItem(key)); } catch { return null; }
  }
  function save(data) {
    memory = data;
    try {
      if (data) sessionStorage.setItem(key, JSON.stringify(data));
      else sessionStorage.removeItem(key);
    } catch { /* A tab without storage can still report a problem. */ }
  }
  function issue(data) {
    const {kind, area} = data;
    const summary = data.summary.trim().replace(/[\r\n]+/g, ' ');
    const details = data.details.trim();
    if (!['Bug', 'Idea'].includes(kind) || !areas.includes(area)) throw Error('Choose a type and an area.');
    if (!summary || summary.length > 120) throw Error('Enter a short title for this issue.');
    if (!details || details.length > 2400) throw Error('Add details in 2,400 characters or fewer.');
    return {title: '[' + kind + '] ' + summary, body: '**Area** · ' + area + '\n\n' + details};
  }
  function urlFor(data) {
    const url = new URL(tracker + '/new');
    url.search = new URLSearchParams({...issue(data),labels:data.kind === 'Bug' ? 'bug' : 'enhancement'});
    if (url.href.length > 7000) throw Error('This text is too long for a GitHub link. Shorten it or copy it to a new issue on GitHub.');
    return url.href;
  }

  function open(area) {
    const data = read();
    show('Report an issue', `
      <form id="issueForm" autocomplete="off">
        <div class="issueSource">
          <a href="${tracker}" target="_blank" rel="noopener noreferrer">Patient Hunter · GitHub Issues ${icon('next',14)}</a>
          <span>Public</span>
        </div>
        <p class="tip">Anyone can read published issues. Leave out owner codes, passwords and personal details.</p>
        <fieldset class="issueKinds">
          <legend>Issue type</legend>
          <label><input type="radio" name="kind" value="Bug" checked><span>${icon('flag')} Bug report</span></label>
          <label><input type="radio" name="kind" value="Idea"><span>${icon('spark')} Suggestion</span></label>
        </fieldset>
        ${field('Title','<input name="summary" required maxlength="120" placeholder="Summarise in one line">')}
        ${field('Area','<select name="area">'+opts(areas,area)+'</select>')}
        ${field('Details','<textarea name="details" required rows="3" maxlength="2400"></textarea>')}
        <p class="tip" id="issueAudience">Only these fields go to GitHub. Choose Create there to make the issue public.</p>
        <p class="issueResult" role="status"></p>
      </form>`,
      '<button type="button" id="clearIssueDraft" class="plain">Clear draft</button>' +
      '<button type="submit" form="issueForm" class="primary" id="sendIssue" aria-describedby="issueAudience">Review on GitHub ' + icon('next',16) + '</button>');
    const form = $('#issueForm'), fields = form.elements;
    if (data) {
      for (const name of ['kind','summary','area','details']) {
        if (typeof data[name] === 'string') fields.namedItem(name).value = data[name];
      }
    }
    function hint() {
      fields.details.placeholder = fields.kind.value === 'Bug'
        ? 'What did you try, what happened and what did you expect?'
        : 'What would you like to do? How would it help at the painting desk?';
    }
    const contents = () => Object.fromEntries(new FormData(form));
    const status = form.querySelector('.issueResult');
    hint();
    form.addEventListener('input', () => {
      hint();
      save(contents());
      status.textContent = '';
      $('#err').textContent = '';
    });
    $('#clearIssueDraft').onclick = () => {
      save(null);
      form.reset();
      hint();
      status.textContent = 'Draft cleared.';
      $('#err').textContent = '';
      fields.summary.focus();
    };
    form.addEventListener('submit', event => {
      event.preventDefault();
      try {
        const data = contents();
        const href = urlFor(data);
        save(data);
        status.textContent = '';
        const link = document.createElement('a');
        link.href = href;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = 'Open the filled-in issue';
        status.append(link, ' and choose Create on GitHub to make it public. This draft stays in this tab until cleared.');
        link.click();
      } catch (e) { error(e); }
    });
  }
  return {open, issue, urlFor};
})();
if (typeof module !== 'undefined') module.exports = IssueReport;
