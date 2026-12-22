'use strict';

(() => {
  const STORAGE_KEY = 'contactHub.contacts.v1';
  const MAX_PHOTO_SIZE = 1024 * 1024;
  const GROUPS = new Set(['family', 'friends', 'work', 'school', 'other']);
  const AVATAR_COLORS = ['#3b82f6', '#6366f1', '#ec4899', '#10b981', '#f97316', '#8b5cf6', '#0ea5e9'];

  const elements = {
    totalContacts: document.getElementById('totalContacts'),
    favoritesCount: document.getElementById('favoritesCount'),
    emergencyCount: document.getElementById('emergencyCount'),
    contactsCount: document.getElementById('contactsCount'),
    searchInput: document.getElementById('searchInput'),
    rowData: document.getElementById('rowData'),
    favoritesList: document.getElementById('favoritesList'),
    emergencyList: document.getElementById('emergencyList'),
    addContactBtn: document.getElementById('addContactBtn'),
    modal: document.getElementById('addContactModal'),
    modalTitle: document.getElementById('addContactModalLabel'),
    form: document.getElementById('contactForm'),
    saveBtn: document.getElementById('saveContactBtn'),
    updateBtn: document.getElementById('updateContactBtn'),
    photoInput: document.getElementById('photoInput'),
    photoPreview: document.getElementById('photoPreview'),
    fullName: document.getElementById('fullName'),
    phoneNumber: document.getElementById('phoneNumber'),
    emailAddress: document.getElementById('emailAddress'),
    address: document.getElementById('address'),
    group: document.getElementById('group'),
    notes: document.getElementById('notes'),
    isFavorite: document.getElementById('isFavorite'),
    isEmergency: document.getElementById('isEmergency')
  };

  let contacts = loadContacts();
  let editingContactId = null;
  let selectedPhoto = '';

  const modalInstance = window.bootstrap && elements.modal
    ? window.bootstrap.Modal.getOrCreateInstance(elements.modal)
    : null;

  function createId() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID();
    }
    return `contact-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }

  function normalizeContact(item) {
    const createdAt = Number(item.createdAt) || Date.now();
    return {
      id: String(item.id || createId()),
      name: String(item.name || '').trim(),
      phone: String(item.phone || '').trim(),
      email: String(item.email || '').trim(),
      address: String(item.address || '').trim(),
      group: GROUPS.has(item.group) ? item.group : 'other',
      notes: String(item.notes || '').trim(),
      favorite: Boolean(item.favorite),
      emergency: Boolean(item.emergency),
      photo: typeof item.photo === 'string' && item.photo.startsWith('data:image/') ? item.photo : '',
      createdAt,
      updatedAt: Number(item.updatedAt) || createdAt
    };
  }

  function loadContacts() {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (!stored) return [];
      const parsed = JSON.parse(stored);
      if (!Array.isArray(parsed)) return [];

      return parsed
        .filter((item) => item && typeof item === 'object')
        .map(normalizeContact)
        .filter((item) => item.name && item.phone);
    } catch (error) {
      console.error('Could not read contacts from LocalStorage:', error);
      window.addEventListener('DOMContentLoaded', () => {
        showAlert('error', 'Saved contacts could not be loaded', 'Browser storage may be unavailable or contain invalid data.');
      }, { once: true });
      return [];
    }
  }

  function persistContacts(nextContacts) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextContacts));
      contacts = nextContacts;
      renderContacts();
      return true;
    } catch (error) {
      console.error('Could not save contacts to LocalStorage:', error);
      const message = error && error.name === 'QuotaExceededError'
        ? 'Browser storage is full. Remove a large contact photo and try again.'
        : 'LocalStorage is unavailable in this browser.';
      showAlert('error', 'Could not save changes', message);
      return false;
    }
  }

  function escapeHTML(value) {
    return String(value ?? '').replace(/[&<>"']/g, (character) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    })[character]);
  }

  function initials(name) {
    return String(name || '?')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => Array.from(part)[0] || '')
      .join('')
      .toUpperCase() || '?';
  }

  function avatarColor(name) {
    const score = Array.from(String(name || '')).reduce((total, character) => total + character.charCodeAt(0), 0);
    return AVATAR_COLORS[score % AVATAR_COLORS.length];
  }

  function avatarMarkup(contact, small = false) {
    const className = small ? 'sidebar-contact-avatar' : 'contact-avatar';
    const statusClasses = small ? '' : `${contact.favorite ? ' favorite' : ''}${contact.emergency ? ' emergency' : ''}`;
    if (contact.photo) {
      return `<div class="${className}${statusClasses}"><img src="${escapeHTML(contact.photo)}" alt="${escapeHTML(contact.name)}" /></div>`;
    }
    return `<div class="${className}${statusClasses}" style="background:${avatarColor(contact.name)}">${escapeHTML(initials(contact.name))}</div>`;
  }

  function safeTel(phone) {
    const value = String(phone || '').trim();
    return `${value.startsWith('+') ? '+' : ''}${value.replace(/\D/g, '')}`;
  }

  function phoneLink(phone) {
    return `tel:${safeTel(phone)}`;
  }

  function emailLink(email) {
    return `mailto:${encodeURIComponent(String(email || '').trim()).replace(/%40/gi, '@')}`;
  }

  function groupLabel(group) {
    const value = GROUPS.has(group) ? group : 'other';
    return value.charAt(0).toUpperCase() + value.slice(1);
  }

  function contactCardMarkup(contact) {
    const id = escapeHTML(contact.id);
    const hasEmail = Boolean(contact.email);
    return `
      <div class="col-md-6" data-contact-id="${id}">
        <article class="contact-card">
          <div class="contact-header">
            ${avatarMarkup(contact)}
            <div class="contact-info">
              <h4>${escapeHTML(contact.name)}</h4>
            </div>
          </div>

          <div class="contact-details">
            <div class="contact-detail phone">
              <i class="fas fa-phone" aria-hidden="true"></i>
              <span>${escapeHTML(contact.phone)}</span>
            </div>
            ${hasEmail ? `
              <div class="contact-detail email">
                <i class="fas fa-envelope" aria-hidden="true"></i>
                <span>${escapeHTML(contact.email)}</span>
              </div>` : ''}
            ${contact.address ? `
              <div class="contact-detail address">
                <i class="fas fa-map-marker-alt" aria-hidden="true"></i>
                <span>${escapeHTML(contact.address)}</span>
              </div>` : ''}
          </div>

          <div class="contact-tags">
            <span class="tag ${escapeHTML(contact.group)}">${escapeHTML(groupLabel(contact.group))}</span>
            ${contact.emergency ? '<span class="tag emergency"><i class="fas fa-heartbeat" aria-hidden="true"></i> Emergency</span>' : ''}
          </div>
          ${contact.notes ? `<p class="contact-notes">${escapeHTML(contact.notes)}</p>` : ''}

          <div class="contact-actions">
            <a class="contact-action call" href="${phoneLink(contact.phone)}" title="Call ${escapeHTML(contact.name)}" aria-label="Call ${escapeHTML(contact.name)}">
              <i class="fas fa-phone" aria-hidden="true"></i>
            </a>
            ${hasEmail
              ? `<a class="contact-action email" href="${emailLink(contact.email)}" title="Email ${escapeHTML(contact.name)}" aria-label="Email ${escapeHTML(contact.name)}"><i class="fas fa-envelope" aria-hidden="true"></i></a>`
              : '<button class="contact-action email" type="button" title="No email address" aria-label="No email address" disabled><i class="fas fa-envelope" aria-hidden="true"></i></button>'}
            <button class="contact-action favorite${contact.favorite ? ' active' : ''}" type="button" data-action="favorite" data-id="${id}" title="${contact.favorite ? 'Remove from favorites' : 'Add to favorites'}" aria-label="${contact.favorite ? 'Remove from favorites' : 'Add to favorites'}" aria-pressed="${contact.favorite}">
              <i class="${contact.favorite ? 'fas' : 'far'} fa-star" aria-hidden="true"></i>
            </button>
            <button class="contact-action emergency${contact.emergency ? ' active' : ''}" type="button" data-action="emergency" data-id="${id}" title="${contact.emergency ? 'Remove emergency status' : 'Mark as emergency'}" aria-label="${contact.emergency ? 'Remove emergency status' : 'Mark as emergency'}" aria-pressed="${contact.emergency}">
              <i class="${contact.emergency ? 'fas' : 'far'} fa-heart" aria-hidden="true"></i>
            </button>
            <button class="contact-action" type="button" data-action="edit" data-id="${id}" title="Edit contact" aria-label="Edit ${escapeHTML(contact.name)}">
              <i class="fas fa-edit" aria-hidden="true"></i>
            </button>
            <button class="contact-action delete" type="button" data-action="delete" data-id="${id}" title="Delete contact" aria-label="Delete ${escapeHTML(contact.name)}">
              <i class="fas fa-trash" aria-hidden="true"></i>
            </button>
          </div>
        </article>
      </div>`;
  }

  function sidebarCardMarkup(contact, type) {
    const buttonClass = type === 'emergency' ? 'emergency-call' : 'favorites-call';
    return `
      <div class="sidebar-contact-card">
        ${avatarMarkup(contact, true)}
        <div class="sidebar-contact-info">
          <h5>${escapeHTML(contact.name)}</h5>
          <p>${escapeHTML(contact.phone)}</p>
        </div>
        <a class="sidebar-call-btn ${buttonClass}" href="${phoneLink(contact.phone)}" title="Call ${escapeHTML(contact.name)}" aria-label="Call ${escapeHTML(contact.name)}">
          <i class="fas fa-phone" aria-hidden="true"></i>
        </a>
      </div>`;
  }

  function renderSidebar(container, list, type, emptyMessage) {
    container.innerHTML = list.length
      ? list.map((contact) => sidebarCardMarkup(contact, type)).join('')
      : `<p class="empty-state">${emptyMessage}</p>`;
  }

  function normalizeSearch(value) {
    return String(value || '').toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  }

  function renderContacts() {
    const query = normalizeSearch(elements.searchInput.value);
    const queryDigits = query.replace(/\D/g, '');
    const filtered = contacts.filter((contact) => {
      const searchable = normalizeSearch(`${contact.name} ${contact.phone} ${contact.email}`);
      const phoneDigits = contact.phone.replace(/\D/g, '');
      return !query || searchable.includes(query) || (queryDigits.length > 0 && phoneDigits.includes(queryDigits));
    });

    elements.totalContacts.textContent = String(contacts.length);
    elements.favoritesCount.textContent = String(contacts.filter((contact) => contact.favorite).length);
    elements.emergencyCount.textContent = String(contacts.filter((contact) => contact.emergency).length);
    elements.contactsCount.textContent = String(contacts.length);

    if (filtered.length) {
      elements.rowData.innerHTML = filtered.map(contactCardMarkup).join('');
    } else {
      const isSearching = Boolean(query);
      elements.rowData.innerHTML = `
        <div class="col-12">
          <div class="empty-contacts-state">
            <div class="empty-contacts-icon"><i class="fas fa-address-book" aria-hidden="true"></i></div>
            <h4>${isSearching ? 'No contacts found' : 'No contacts yet'}</h4>
            <p>${isSearching ? 'Try searching with another name, phone number, or email.' : 'Click “Add Contact” to get started'}</p>
          </div>
        </div>`;
    }

    renderSidebar(elements.favoritesList, contacts.filter((contact) => contact.favorite), 'favorite', 'No favorites yet');
    renderSidebar(elements.emergencyList, contacts.filter((contact) => contact.emergency), 'emergency', 'No emergency contacts');
  }

  function showAlert(icon, title, text = '') {
    if (window.Swal && typeof window.Swal.fire === 'function') {
      return window.Swal.fire({
        icon,
        title,
        text,
        confirmButtonColor: '#6366f1',
        background: '#ffffff',
        color: '#1a202c'
      });
    }
    window.alert(`${title}${text ? `\n${text}` : ''}`);
    return Promise.resolve({ isConfirmed: true });
  }

  function showSuccess(title, text) {
    if (window.Swal && typeof window.Swal.fire === 'function') {
      return window.Swal.fire({
        icon: 'success',
        title,
        text,
        timer: 1700,
        showConfirmButton: false,
        toast: true,
        position: 'top-end'
      });
    }
    return Promise.resolve();
  }

  function resetValidation() {
    [elements.fullName, elements.phoneNumber, elements.emailAddress].forEach((field) => {
      field.setCustomValidity('');
      field.classList.remove('is-invalid');
    });
  }

  function resetForm() {
    editingContactId = null;
    selectedPhoto = '';
    elements.form.reset();
    resetValidation();
    elements.modalTitle.textContent = 'Add New Contact';
    elements.saveBtn.classList.remove('d-none');
    elements.updateBtn.classList.add('d-none');
    elements.photoInput.value = '';
    elements.photoPreview.innerHTML = '<i class="fas fa-user" aria-hidden="true"></i>';
    elements.photoPreview.style.background = '';
  }

  function openAddModal() {
    resetForm();
    if (modalInstance) modalInstance.show();
  }

  function openEditModal(id) {
    const contact = contacts.find((item) => item.id === id);
    if (!contact) return;

    resetForm();
    editingContactId = contact.id;
    selectedPhoto = contact.photo || '';
    elements.fullName.value = contact.name;
    elements.phoneNumber.value = contact.phone;
    elements.emailAddress.value = contact.email;
    elements.address.value = contact.address;
    elements.group.value = contact.group;
    elements.notes.value = contact.notes;
    elements.isFavorite.checked = contact.favorite;
    elements.isEmergency.checked = contact.emergency;

    if (contact.photo) {
      elements.photoPreview.innerHTML = `<img src="${escapeHTML(contact.photo)}" alt="${escapeHTML(contact.name)}" />`;
    } else {
      elements.photoPreview.innerHTML = `<span>${escapeHTML(initials(contact.name))}</span>`;
      elements.photoPreview.style.background = avatarColor(contact.name);
    }

    elements.modalTitle.textContent = 'Update Contact';
    elements.saveBtn.classList.add('d-none');
    elements.updateBtn.classList.remove('d-none');
    if (modalInstance) modalInstance.show();
  }

  function validateForm() {
    const name = elements.fullName.value.trim();
    const phone = elements.phoneNumber.value.trim();
    const email = elements.emailAddress.value.trim();
    const nameIsValid = name.length >= 2 && name.length <= 60 && /[\p{L}\p{N}]/u.test(name);
    const phoneDigits = phone.replace(/\D/g, '').length;
    const phoneIsValid = /^\+?[\d\s().-]+$/.test(phone) && phoneDigits >= 7 && phoneDigits <= 15;
    const emailIsValid = !email || elements.emailAddress.validity.valid;

    elements.fullName.setCustomValidity(nameIsValid ? '' : 'Please enter a valid name.');
    elements.phoneNumber.setCustomValidity(phoneIsValid ? '' : 'Enter a valid phone number with 7–15 digits.');
    elements.emailAddress.setCustomValidity(emailIsValid ? '' : 'Enter a valid email address.');

    [elements.fullName, elements.phoneNumber, elements.emailAddress].forEach((field) => {
      field.classList.toggle('is-invalid', !field.validity.valid);
    });

    const firstInvalid = [elements.fullName, elements.phoneNumber, elements.emailAddress]
      .find((field) => !field.validity.valid);
    if (firstInvalid) {
      firstInvalid.reportValidity();
      firstInvalid.focus();
      return false;
    }
    return true;
  }

  function getFormData() {
    return {
      name: elements.fullName.value.trim(),
      phone: elements.phoneNumber.value.trim(),
      email: elements.emailAddress.value.trim(),
      address: elements.address.value.trim(),
      group: GROUPS.has(elements.group.value) ? elements.group.value : 'other',
      notes: elements.notes.value.trim(),
      favorite: elements.isFavorite.checked,
      emergency: elements.isEmergency.checked,
      photo: selectedPhoto
    };
  }

  function handleFormSubmit(event) {
    event.preventDefault();
    if (!validateForm()) return;

    const formData = getFormData();
    const now = Date.now();

    if (editingContactId) {
      const current = contacts.find((contact) => contact.id === editingContactId);
      if (!current) {
        showAlert('error', 'Contact not found', 'This contact may have already been deleted.');
        if (modalInstance) modalInstance.hide();
        return;
      }

      const updatedContacts = contacts.map((contact) => contact.id === editingContactId
        ? { ...contact, ...formData, updatedAt: now }
        : contact);

      if (persistContacts(updatedContacts)) {
        if (modalInstance) modalInstance.hide();
        showSuccess('Contact updated!', `${formData.name} has been updated successfully.`);
      }
      return;
    }

    const newContact = {
      id: createId(),
      ...formData,
      createdAt: now,
      updatedAt: now
    };

    if (persistContacts([newContact, ...contacts])) {
      if (modalInstance) modalInstance.hide();
      showSuccess('Contact added!', `${formData.name} has been added to your contacts.`);
    }
  }

  function confirmDelete(contact) {
    const removeContact = () => {
      const updatedContacts = contacts.filter((item) => item.id !== contact.id);
      if (persistContacts(updatedContacts)) {
        showSuccess('Contact deleted', `${contact.name} has been removed.`);
      }
    };

    if (window.Swal && typeof window.Swal.fire === 'function') {
      window.Swal.fire({
        title: 'Are you sure?',
        text: `You are about to delete ${contact.name}. This action cannot be undone.`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'Yes, delete it',
        cancelButtonText: 'Cancel',
        confirmButtonColor: '#ef4444',
        cancelButtonColor: '#718096',
        reverseButtons: true
      }).then((result) => {
        if (result.isConfirmed) removeContact();
      });
    } else if (window.confirm(`Delete ${contact.name}?`)) {
      removeContact();
    }
  }

  function toggleFlag(id, flag) {
    if (!['favorite', 'emergency'].includes(flag)) return;
    const updatedContacts = contacts.map((contact) => contact.id === id
      ? { ...contact, [flag]: !contact[flag], updatedAt: Date.now() }
      : contact);
    persistContacts(updatedContacts);
  }

  function handleContactAction(event) {
    const button = event.target.closest('button[data-action]');
    if (!button) return;

    const { action, id } = button.dataset;
    const contact = contacts.find((item) => item.id === id);
    if (!contact) return;

    if (action === 'favorite') toggleFlag(id, 'favorite');
    if (action === 'emergency') toggleFlag(id, 'emergency');
    if (action === 'edit') openEditModal(id);
    if (action === 'delete') confirmDelete(contact);
  }

  function handlePhotoChange() {
    const file = elements.photoInput.files && elements.photoInput.files[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showAlert('error', 'Invalid file', 'Please choose an image file.');
      elements.photoInput.value = '';
      return;
    }
    if (file.size > MAX_PHOTO_SIZE) {
      showAlert('error', 'Image is too large', 'Please choose an image smaller than 1 MB.');
      elements.photoInput.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      selectedPhoto = String(reader.result || '');
      elements.photoPreview.innerHTML = `<img src="${escapeHTML(selectedPhoto)}" alt="Contact photo preview" />`;
      elements.photoPreview.style.background = '#ffffff';
    };
    reader.onerror = () => showAlert('error', 'Could not load image', 'Please try another image.');
    reader.readAsDataURL(file);
  }

  elements.addContactBtn.addEventListener('click', openAddModal);
  elements.form.addEventListener('submit', handleFormSubmit);
  elements.rowData.addEventListener('click', handleContactAction);
  elements.searchInput.addEventListener('input', renderContacts);
  elements.photoInput.addEventListener('change', handlePhotoChange);
  elements.modal.addEventListener('hidden.bs.modal', resetForm);

  [elements.fullName, elements.phoneNumber, elements.emailAddress].forEach((field) => {
    field.addEventListener('input', () => {
      field.setCustomValidity('');
      field.classList.remove('is-invalid');
    });
  });

  renderContacts();
})();
