import { Injectable } from '@angular/core';
import { Api } from './api';
import { ProjectionSnapshotDTO, TransactionDTO } from '../models/transactions';
import { catchError, Observable, throwError } from 'rxjs';

export interface CreateTransactionDTO {
  amount: number;
  description: string;
  type: string;
  transactionDate: string;
  category?: string;
}

export interface GenerateViewParams {
  days?: number;
  startDate?: string;
  endDate?: string;
}

@Injectable({
  providedIn: 'root',
})
export class Transactions {
  constructor(private api: Api) {}

  generateView(params: number | GenerateViewParams = 30): Observable<ProjectionSnapshotDTO> {
    let query: string;
    if (typeof params === 'number') {
      query = `days=${params}`;
    } else if (params.startDate && params.endDate) {
      query = `startDate=${encodeURIComponent(params.startDate)}&endDate=${encodeURIComponent(params.endDate)}`;
    } else {
      query = `days=${params.days ?? 30}`;
    }

    return this.api.get<ProjectionSnapshotDTO>(`transaction/generateview/?${query}`).pipe(
      catchError((err) => {
        return throwError(() => err);
      })
    );
  }

  createTransaction(dto: CreateTransactionDTO): Observable<TransactionDTO> {
    return this.api.post<TransactionDTO>(dto, 'transaction/').pipe(
      catchError((err) => {
        return throwError(() => err);
      })
    );
  }

  updateTransaction(id: string, dto: CreateTransactionDTO): Observable<TransactionDTO> {
    return this.api.put<TransactionDTO>(dto, `transaction/${id}`).pipe(
      catchError((err) => {
        return throwError(() => err);
      })
    );
  }

  deleteTransaction(id: string): Observable<string> {
    return this.api.delete<string>(`transaction/${id}`, { responseType: 'text' as 'json' }).pipe(
      catchError((err) => {
        return throwError(() => err);
      })
    );
  }
}
