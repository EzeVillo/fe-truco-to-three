import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import type { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import type {
  ChatParentType,
  ChatView,
  SendMessageResponse,
} from '../../../core/models/chat.models';

@Injectable({ providedIn: 'root' })
export class ChatApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiUrl;

  /** GET /api/chats/by-parent/{parentType}/{parentId} — bootstrap / reconexión (§7.3). */
  getByParent(parentType: ChatParentType, parentId: string): Observable<ChatView> {
    return this.http.get<ChatView>(
      `${this.baseUrl}/chats/by-parent/${parentType}/${encodeURIComponent(parentId)}`,
    );
  }

  /** POST /api/chats/by-parent/{parentType}/{parentId}/messages — enviar mensaje (§7.4). */
  sendToParent(
    parentType: ChatParentType,
    parentId: string,
    content: string,
  ): Observable<SendMessageResponse> {
    return this.http.post<SendMessageResponse>(
      `${this.baseUrl}/chats/by-parent/${parentType}/${encodeURIComponent(parentId)}/messages`,
      { content },
    );
  }
}
