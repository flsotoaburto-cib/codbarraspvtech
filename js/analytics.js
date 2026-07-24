window.StockScanAnalytics={
 daysUntil(date){if(!date)return Infinity;const a=new Date();a.setHours(0,0,0,0);const b=new Date(date+'T00:00:00');return Math.ceil((b-a)/86400000)},
 monthKey(date=new Date()){return new Date(date).toISOString().slice(0,7)},
 movementAmount(m){return Number(m.totalAmount ?? (Number(m.qty||0)*Number(m.unitPrice||m.price||0)))},
 expenseSeries(movements,days){const out={};for(let i=days-1;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);out[d.toISOString().slice(0,10)]=0}for(const m of movements){if(m.type!=='entrada')continue;const d=(m.purchaseDate||m.date||'').slice(0,10);if(d in out)out[d]+=this.movementAmount(m)}return out}
};
