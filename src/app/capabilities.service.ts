import {inject, Injectable} from '@angular/core';
import {HttpClient} from '@angular/common/http';
import {EMPTY, Observable} from 'rxjs';
import {AppConfigService} from './app-config.service';

export interface Capability {
  id?: string;  // assigned by the backend when the capability is first saved
  capability_type: string;
  endpoint: string;
  version: string;
  api_spec: string;
  protocol: string;
  status: string;
}

export interface CapabilitiesObject {
  node_endpoint: string;
  capabilities: Capability[];
}

export interface VocabularyTerm {
  value: string;
  description?: string;
  deprecated?: boolean;
}

export interface Vocabularies {
  capability_type?: VocabularyTerm[];
  protocol?: VocabularyTerm[];
  status?: VocabularyTerm[];
}

@Injectable({ providedIn: 'root' })
export class CapabilitiesService {

  private http = inject(HttpClient);
  private appConfig = inject(AppConfigService);

  getCapabilities() {
    return this.http.get<CapabilitiesObject>(`${this.appConfig.apiBaseUrl}/endpoint`);
  }

  /** the central lists of suggested values, or nothing if no URL is configured */
  getVocabularies(): Observable<Vocabularies> {
    const url = this.appConfig.vocabulariesUrl;
    return url ? this.http.get<Vocabularies>(url) : EMPTY;
  }

  updateCapabilities(capabilitiesObject: CapabilitiesObject): Observable<unknown> {
    const sanitized = {
      ...capabilitiesObject,
      capabilities: capabilitiesObject.capabilities.map(cap =>
        Object.fromEntries(
          Object.entries(cap).map(([key, value]) => [key, value === '' ? null : value])
        )
      )
    };
    return this.http.put(`${this.appConfig.apiBaseUrl}/endpoint`, sanitized);
  }

}
