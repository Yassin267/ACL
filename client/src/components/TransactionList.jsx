import React from 'react';
import { fmtDT } from '../utils/format.js';

export default function TransactionList({ transactions = [], title = 'Recent transactions', emptyMessage = 'No transactions found.' }){
  if(!transactions || transactions.length === 0){
    return <div className="card empty">{emptyMessage}</div>;
  }

  return (
    <div className="card">
      <h3 style={{display:'flex',alignItems:'center',justifyContent:'space-between'}}>
        <span>{title}</span>
        <span className="small">Showing {transactions.length}</span>
      </h3>
      <table className="table" role="table" aria-label={title}>
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Description</th>
            <th scope="col" style={{textAlign:'right'}}>Amount</th>
            <th scope="col">Status</th>
          </tr>
        </thead>
        <tbody>
          {transactions.map((t,i)=> {
            const amt = Number(t.amount || 0);
            const isDebit = amt < 0;
            const sign = isDebit ? '-' : '+';
            const display = `${sign}$${Math.abs(amt).toFixed(2)}`;
            const color = isDebit ? '#ef4444' : '#86efac';
            return (
              <tr key={t.id || t.sourceId || i}>
                <td className="small">{fmtDT(t.date || t.createdAt || t.timestamp)}</td>
                <td>{t.description || t.type || '—'}</td>
                <td style={{textAlign:'right', fontWeight:700, color}} aria-label={`Amount ${display}`}>{display}</td>
                <td>
                  <span className={`badge ${t.status==='ok'?'ok':t.status==='pending'?'warn':'bad'}`}>{t.status || 'unknown'}</span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
