// A plan's product_id stays unchanged. Its nullable cookbook_id holds the one chosen book.
export const planBooks = ['book-1798187232003','book-1798529628185'];
export const isPlan = (kind?:string)=>kind==='diet'||kind==='coaching';
