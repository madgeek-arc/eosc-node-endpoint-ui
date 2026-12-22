import { Component, OnInit } from '@angular/core';
import { CapabilitiesService, Capability, CapabilitiesObject } from './capabilities.service';
import {AuthService} from './authentication.service.component';

@Component({
  selector: 'app-capabilities',
  standalone: false,
  templateUrl: './capabilities.component.html'
})
export class CapabilitiesComponent implements OnInit {
  data: CapabilitiesObject | null = null;
  editingNodeEndpoint = false; // toggle state
  loading = false;
  success: string | null = null;
  error: string | null = null;

  newCapability: Capability = { capability_type: '', endpoint: '', version: '', api_spec: '', protocol: '', status: '' };
  selectedCapability: Capability | null = null;  // for modal editing
  oldCapabilityType: string | null = null;

  capabilityTypes: string[] = [
    'AAI',
    'Accounting',
    'Monitoring',
    'Execution Framework',
    'Helpdesk',
    'Integration Suite',
    'Messaging',
    'PID',
    'Resource Catalogue',
    'Front Office',
    'Order Management',
    'Application Deployment Management'
  ];

  protocols: string[] = [
    'REST',
    'SOAP',
    'gRPC',
    'SSE',
    'WebSocket',
    'RSocket'
  ];

  statuses: string[] = [
    'OPERATIONAL',
    'MAINTENANCE',
    'UNAVAILABLE'
  ];

  selectedType = '';
  isCustomType = false;

  selectedEditType = '';
  isCustomEditType = false;

  selectedProtocol = '';
  isCustomProtocol = false;

  selectedStatus = '';
  isCustomStatus = false;

  onTypeChange(value: string) {
    this.isCustomType = value === '__other__';
    this.newCapability.capability_type = this.isCustomType ? '' : value;
  }

  onEditTypeChange(value: string) {
    if (!this.selectedCapability) return;
    this.isCustomEditType = value === '__other__';
    this.selectedCapability.capability_type = this.isCustomEditType ? '' : value;
  }

  onProtocolChange(value: string) {
    if (value === '__other__') {
      this.isCustomProtocol = true;
      this.newCapability.protocol = '';
      if (this.selectedCapability) this.selectedCapability.protocol = '';
    } else {
      this.isCustomProtocol = false;
      this.newCapability.protocol = value;
      if (this.selectedCapability) this.selectedCapability.protocol = value;
    }
  }

  onStatusChange(value: string) {
    if (value === '__other__') {
      this.isCustomStatus = true;
      this.newCapability.status = '';
      if (this.selectedCapability) this.selectedCapability.status = '';
    } else {
      this.isCustomStatus = false;
      this.newCapability.status = value;
      if (this.selectedCapability) this.selectedCapability.status = value;
    }
  }

  constructor(protected authService: AuthService, private capService: CapabilitiesService) {}

  ngOnInit() {
    this.loadCapabilities();
  }

  isUrl(value: string): boolean {
    return /^https?:\/\//.test(value);
  }

  loadCapabilities() {
    this.loading = true;
    this.error = null;
    this.capService.getCapabilities().subscribe({
      next: (res) => {
        // always normalize to avoid null errors
        this.data = {
          ...res,
          capabilities: res.capabilities ?? []
        };
        this.loading = false;
      },
      error: (err) => {
        console.error(err);
        this.error = 'Failed to load.';
        this.loading = false;
      }
    });
  }

  /** Add new capability */
  addCap() {
    if (!this.data) return;
    const missing = [
      !this.newCapability.capability_type.trim() && 'Capability Type',
      !this.newCapability.endpoint.trim() && 'Endpoint',
    ].filter(Boolean);
    if (missing.length) {
      this.showError(`${missing.join(' and ')} ${missing.length > 1 ? 'are' : 'is'} required.`);
      return;
    }
    if (this.isCapabilityTypeUsed(this.newCapability.capability_type)) {
      this.showError('This capability type is already added.');
      window.scrollTo(0, 0);
      return;
    }

    const updatedData: CapabilitiesObject = {
      ...this.data,
      capabilities: [...(this.data.capabilities ?? []), { ...this.newCapability }]
    };

    this.capService.updateCapabilities(updatedData).subscribe({
      next: () => {
        this.loadCapabilities();
        this.selectedType = '';
        this.isCustomType = false;
        this.newCapability = { capability_type: '', endpoint: '', version: '', api_spec: '', protocol: '', status: '' };
        this.resetProtocolStatusState();
        this.showSuccess('Capability added successfully!');
      },
      error: (err) => {
        console.error('Update failed', err);
        this.showError('Failed to submit.', err, updatedData, updatedData.capabilities.length - 1);
      }
    });

    window.scrollTo(0, 0);
  }

  /** Open delete confirmation modal */
  confirmDelete(cap: Capability) {
    this.selectedCapability = { ...cap };
    const modal = document.getElementById('delete-modal');
    if (modal) {
      // @ts-ignore
      UIkit.modal(modal).show();
    }
  }

  /** Execute deletion */
  deleteCap() {
    if (!this.selectedCapability || !this.data) return;

    const updatedData: CapabilitiesObject = {
      ...this.data,
      capabilities: (this.data.capabilities ?? []).filter(
        c => c.capability_type !== this.selectedCapability!.capability_type
      )
    };

    this.capService.updateCapabilities(updatedData).subscribe({
      next: () => {
        this.loadCapabilities();
        this.showSuccess('Deleted successfully!');
        this.closeDeleteModal();
      },
      error: (err) => {
        console.error('Delete failed', err);
        this.showError('Failed to delete.', err, updatedData);
        this.closeDeleteModal();
      }
    });
  }

  /** Close the delete modal */
  closeDeleteModal() {
    this.selectedCapability = null;
    const modal = document.getElementById('delete-modal');
    if (modal) {
      // @ts-ignore
      UIkit.modal(modal).hide();
    }
  }

  /** Open modal for editing */
  editCap(cap: Capability) {
    this.selectedCapability = { ...cap }; // make a copy
    this.oldCapabilityType = cap.capability_type; // store original type

    // Pre-populate type dropdown
    this.isCustomEditType = !this.capabilityTypes.includes(cap.capability_type);
    this.selectedEditType = this.isCustomEditType ? '__other__' : cap.capability_type;

    // Pre-populate protocol dropdown
    if (this.protocols.includes(cap.protocol)) {
      this.selectedProtocol = cap.protocol;
      this.isCustomProtocol = false;
    } else {
      this.selectedProtocol = '__other__';
      this.isCustomProtocol = true;
    }

    // Pre-populate status dropdown
    if (this.statuses.includes(cap.status)) {
      this.selectedStatus = cap.status;
      this.isCustomStatus = false;
    } else {
      this.selectedStatus = '__other__';
      this.isCustomStatus = true;
    }

    const modal = document.getElementById('edit-modal');
    if (modal) {
      // @ts-ignore
      UIkit.modal(modal).show();
    }
  }

  /** Save changes from modal */
  saveEdit() {
    if (!this.selectedCapability || !this.data || !this.oldCapabilityType) return;
    if (this.isCapabilityTypeUsedInEdit(this.selectedCapability.capability_type)) {
      this.showError('This capability type is already added.');
      this.closeEditModal();
      window.scrollTo(0, 0);
      return;
    }

    const updatedData: CapabilitiesObject = {
      ...this.data,
      capabilities: (this.data.capabilities ?? []).map(c =>
        c.capability_type === this.oldCapabilityType
          ? { ...this.selectedCapability! }
          : c
      )
    };

    const editedIndex = (this.data.capabilities ?? []).findIndex(
      c => c.capability_type === this.oldCapabilityType
    );

    this.capService.updateCapabilities(updatedData).subscribe({
      next: () => {
        this.loadCapabilities();
        this.showSuccess('Saved successfully!');
        this.closeEditModal();
      },
      error: (err) => {
        console.error('Update failed', err);
        this.showError('Failed to save.', err, updatedData, editedIndex);
        this.closeEditModal();
      }
    });

    this.resetProtocolStatusState();
  }

  closeEditModal() {
    // reset dropdown state
    this.selectedProtocol = '';
    this.selectedStatus = '';
    this.isCustomProtocol = false;
    this.isCustomStatus = false;
    this.selectedCapability = null;
    this.oldCapabilityType = null;
    const modal = document.getElementById('edit-modal');
    if (modal) {
      // @ts-ignore
      UIkit.modal(modal).hide();
    }
    this.resetProtocolStatusState();
  }

  /** node_endpoint */
  toggleNodeEndpointEdit() {
    if (!this.editingNodeEndpoint) {
      this.editingNodeEndpoint = true; // Enter edit mode
    } else {
      this.saveNodeEndpoint(); // Save and exit edit mode
    }
  }

  saveNodeEndpoint() {
    if (!this.data) return;

    const updatedData: CapabilitiesObject = {
      ...this.data,
      node_endpoint: this.data.node_endpoint
    };

    this.capService.updateCapabilities(updatedData).subscribe({
      next: () => {
        this.showSuccess('Node endpoint updated successfully!');
        this.editingNodeEndpoint = false; // disable input again
        this.loadCapabilities();
      },
      error: (err) => {
        console.error('Update failed', err);
        this.showError('Failed to update node endpoint.', err);
      }
    });
  }

  /** helper methods to check if a capability type is used */
  isCapabilityTypeUsed(option: string): boolean {
    return this.data?.capabilities?.some(cap => this.sameType(cap.capability_type, option)) ?? false;
  }

  isCapabilityTypeUsedInEdit(option: string): boolean {
    // Allow the current capability type being edited
    if (this.oldCapabilityType && this.sameType(this.oldCapabilityType, option)) return false;
    // Disable others that are already used
    return this.isCapabilityTypeUsed(option);
  }

  /** matches the back end rule: ignore case and surrounding spaces */
  private sameType(a: string, b: string): boolean {
    return a?.trim().toLowerCase() === b?.trim().toLowerCase();
  }

  /** resets protocol and status fields */
  resetProtocolStatusState() {
    this.selectedProtocol = '';
    this.selectedStatus = '';
    this.isCustomProtocol = false;
    this.isCustomStatus = false;
    this.newCapability.protocol = '';
    this.newCapability.status = '';
  }

  /** success and error message helpers */
  private showSuccess(msg: string) {
    this.success = msg;
    setTimeout(() => (this.success = null), 5000);
  }

  /** shows the back end's reason in plain words if there is one, otherwise the fallback message */
  private showError(
    fallback: string,
    err?: { error?: { detail?: string } },
    sent?: CapabilitiesObject,
    submittedIndex?: number
  ) {
    const detail = err?.error?.detail;
    this.error = detail ? this.describe(detail, sent, submittedIndex) : fallback;
    window.scrollTo(0, 0);
    setTimeout(() => (this.error = null), 5000);
  }

  /** turns e.g. "capabilities[1].endpoint is required" into "Endpoint is required (AAI)." */
  private describe(detail: string, sent?: CapabilitiesObject, submittedIndex?: number): string {
    const match = /^(?:capabilities\[(\d+)\]\.)?(\w+) (is required|must not be empty|repeats)/.exec(detail);
    if (!match) return detail;

    const [, index, field, problem] = match;
    const labels: Record<string, string> = {
      node_endpoint: 'Node Endpoint',
      capability_type: 'Capability Type',
      endpoint: 'Endpoint',
      version: 'Version',
      api_spec: 'API Specification',
      protocol: 'Protocol',
      status: 'Status'
    };
    const label = labels[field] ?? field;

    // name the capability only when it is not the one the user just submitted
    const type = index === undefined ? '' : sent?.capabilities[Number(index)]?.capability_type;
    const where = type && Number(index) !== submittedIndex ? ` (${type})` : '';

    if (problem === 'repeats') return `This capability type is already added${where}.`;
    if (problem === 'must not be empty') return `${label} cannot be blank${where}.`;
    return `${label} is required${where}.`;
  }

  /** scroll helper */
  scrollToForm() {
    const form = document.querySelector('form');
    if (form) {
      form.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
}
