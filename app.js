// Kesar Bakes menu and cart. menu-data.js gives MENU; cart.js gives Cart.
'use strict';

const els = {
  filters: document.querySelector('.filters'),
  menu: document.getElementById('menu'),
  lines: document.getElementById('cart-lines'),
  empty: document.getElementById('cart-empty'),
  code: document.getElementById('code'),
  subtotal: document.getElementById('subtotal'),
  discount: document.getElementById('discount'),
  payable: document.getElementById('payable'),
  note: document.getElementById('delivery-note'),
  live: document.getElementById('cart-live'),
};

let cart = Cart.loadCart(window.localStorage);
let category = 'All';

function renderFilters() {
  const categories = ['All', ...new Set(MENU.map((item) => item.category))];
  els.filters.replaceChildren();

  categories.forEach((cat) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = cat;
    btn.setAttribute('aria-pressed', String(cat === category));
    btn.addEventListener('click', () => {
      category = cat;
      renderFilters();
      renderMenu();
    });
    els.filters.appendChild(btn);
  });
}

function renderMenu() {
  const visible = category === 'All'
    ? MENU
    : MENU.filter((item) => item.category === category);

  els.menu.replaceChildren();

  visible.forEach((item, index) => {
    const card = document.createElement('article');
    card.className = 'card';

    if (item.image) {
      const img = document.createElement('img');
      img.src = item.image;
      img.alt = item.alt || item.name;
      img.width = item.width || 400;
      img.height = item.height || 300;
      if (index === 0) {
        img.fetchPriority = 'high';
      } else {
        img.loading = 'lazy';
      }
      card.appendChild(img);
    }

    const body = document.createElement('div');
    body.className = 'card-body';

    const title = document.createElement('h3');
    title.textContent = item.name;
    body.appendChild(title);

    if (item.description) {
      const desc = document.createElement('p');
      desc.textContent = item.description;
      body.appendChild(desc);
    }

    const price = document.createElement('p');
    price.className = 'price';
    price.textContent = item.priceNote || Cart.formatINR(item.price);
    body.appendChild(price);

    const btn = document.createElement('button');
    btn.type = 'button';

    if (item.orderable === false) {
      btn.textContent = 'Enquire';
      btn.addEventListener('click', () => {
        const itemSelect = document.getElementById('item') || document.querySelector('[name="item"]');
        if (itemSelect) itemSelect.value = item.id;
        const form = document.querySelector('form');
        if (form) {
          form.scrollIntoView({ behavior: 'smooth' });
          const firstInput = form.querySelector('input, select, textarea');
          if (firstInput) firstInput.focus();
        }
      });
    } else {
      btn.textContent = 'Add to cart';
      btn.addEventListener('click', () => {
        update(Cart.addItem(cart, item.id, 1));
        if (els.live) {
          els.live.textContent = `Added ${item.name}`;
        }
      });
    }

    body.appendChild(btn);
    card.appendChild(body);
    els.menu.appendChild(card);
  });
}

function renderCart() {
  const lines = Cart.cartLines(cart, MENU);
  els.lines.replaceChildren();

  lines.forEach((line) => {
    const li = document.createElement('li');
    li.className = 'cart-line';

    const label = document.createElement('span');
    label.textContent = `${line.name} (${Cart.formatINR(line.price)} × ${line.qty}) = ${Cart.formatINR(line.lineTotal)}`;
    li.appendChild(label);

    const controls = document.createElement('div');
    controls.className = 'cart-controls';

    const decBtn = document.createElement('button');
    decBtn.type = 'button';
    decBtn.textContent = '-';
    decBtn.setAttribute('aria-label', `Decrease ${line.name}`);
    decBtn.addEventListener('click', () => {
      update(Cart.setQuantity(cart, line.id, line.qty - 1));
    });

    const incBtn = document.createElement('button');
    incBtn.type = 'button';
    incBtn.textContent = '+';
    incBtn.setAttribute('aria-label', `Increase ${line.name}`);
    incBtn.addEventListener('click', () => {
      update(Cart.setQuantity(cart, line.id, line.qty + 1));
    });

    const remBtn = document.createElement('button');
    remBtn.type = 'button';
    remBtn.textContent = 'Remove';
    remBtn.setAttribute('aria-label', `Remove ${line.name}`);
    remBtn.addEventListener('click', () => {
      update(Cart.removeItem(cart, line.id));
    });

    controls.append(decBtn, incBtn, remBtn);
    li.appendChild(controls);
    els.lines.appendChild(li);
  });

  const sub = Cart.subtotal(cart, MENU);
  const disc = Cart.discountFor(sub, els.code ? els.code.value : '');
  const pay = sub - disc;
  const gap = Cart.freeDeliveryGap(pay);

  if (els.subtotal) els.subtotal.textContent = Cart.formatINR(sub);
  if (els.discount) els.discount.textContent = Cart.formatINR(disc);
  if (els.payable) els.payable.textContent = Cart.formatINR(pay);

  if (els.note) {
    els.note.textContent = gap > 0
      ? `Add ${Cart.formatINR(gap)} more for free delivery (within 5 km)`
      : 'You unlocked free delivery (within 5 km)!';
  }

  if (els.empty) {
    els.empty.hidden = lines.length > 0;
  }

  Cart.saveCart(window.localStorage, cart);
}

function update(newCart) {
  cart = newCart;
  renderCart();
}

function initForm() {
  const form = document.getElementById('enquiry-form') || document.querySelector('form');
  if (!form) return;

  const itemSelect = form.querySelector('[name="item"]');
  if (itemSelect && itemSelect.options.length <= 1) {
    MENU.forEach((m) => {
      const opt = document.createElement('option');
      opt.value = m.id;
      opt.textContent = m.name;
      itemSelect.appendChild(opt);
    });
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const formData = new FormData(form);
    const data = Object.fromEntries(formData.entries());
    const today = new Date().toISOString().slice(0, 10);

    form.querySelectorAll('.field-error, [data-error]').forEach((el) => {
      el.textContent = '';
    });
    form.querySelectorAll('[aria-invalid]').forEach((el) => {
      el.removeAttribute('aria-invalid');
    });

    const result = Cart.validateEnquiry(data, today, MENU);
    if (!result.ok) {
      const fields = Object.keys(result.errors);
      fields.forEach((field) => {
        const input = form.querySelector(`[name="${field}"]`);
        if (input) input.setAttribute('aria-invalid', 'true');
        const errEl =
          document.getElementById(`${field}-error`) ||
          form.querySelector(`[data-error="${field}"]`);
        if (errEl) errEl.textContent = result.errors[field];
      });

      const firstInvalid = form.querySelector('[aria-invalid="true"]');
      if (firstInvalid) firstInvalid.focus();
      return;
    }

    const status = document.getElementById('form-status') || document.getElementById('enquiry-status');
    if (status) {
      status.textContent = 'Thank you! Your order enquiry has been received.';
    }
    form.reset();
  });
}

if (els.code) {
  els.code.addEventListener('input', renderCart);
}
renderFilters();
renderMenu();
renderCart();
initForm();