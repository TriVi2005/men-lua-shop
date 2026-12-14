// Bốn đoạn giới thiệu. Khi cuộn qua từng đoạn, camera 3D bay tới món gốm tương ứng.
const STEPS = [
  {
    tag: 'Hũ men tro',
    title: 'Men chảy thành vệt, không chiếc nào giống chiếc nào',
    text: 'Men pha từ tro rơm, gặp lửa thì chảy xuống thành những vệt vàng nâu. Nắp khít, hợp đựng trà, đường hay gia vị.',
    category: 'Hũ',
    from: '560.000₫',
  },
  {
    tag: 'Bát men lam',
    title: 'Hoa sen vẽ tay quanh thân bát',
    text: 'Hoa văn vẽ bằng ô-xít cô-ban dưới lớp men trong, nên màu xanh không phai khi rửa. Lòng bát rộng, dùng cho cơm, canh hay chè.',
    category: 'Bát',
    from: '280.000₫',
  },
  {
    tag: 'Chén men hỏa biến',
    title: 'Lửa quyết định màu cuối cùng',
    text: 'Cùng một lớp men, chỗ lửa mạnh thành đỏ gạch, chỗ khói nhiều ngả xanh tím. Mỗi chén ra lò mang một vệt màu riêng.',
    category: 'Chén',
    from: '360.000₫',
  },
];

export function Story({ ref, onCategory }) {
  return (
    <section className="story" id="story" ref={ref}>
      <div className="step" id="s0">
        <div className="copy">
          <span className="tag">Gốm vuốt tay, nung lửa củi</span>
          <h1>Gốm men lam cho bàn trà nhà bạn</h1>
          <p>Mỗi chiếc bình được vuốt trên bàn xoay, vẽ tay bằng men cô-ban rồi nung hai ngày trong lò củi. Cuộn xuống để xem từng dòng gốm xoay trước mắt.</p>
          <div className="row">
            <a className="btn fire" href="#shop">Mua ngay</a>
            <a className="btn ghost" href="#s1">Xem bộ sưu tập</a>
          </div>
        </div>
        <div className="scrollHint" aria-hidden="true">Cuộn xuống<i></i></div>
      </div>

      {STEPS.map((s, i) => (
        // Đoạn lẻ chữ nằm bên phải (class "r"), món gốm bên trái, và ngược lại.
        <div className={i % 2 === 0 ? 'step r' : 'step'} id={`s${i + 1}`} key={s.category}>
          <div className="copy">
            <span className="tag">{s.tag}</span>
            <h2>{s.title}</h2>
            <p>{s.text}</p>
            <div className="row">
              <button className="btn fire" onClick={() => onCategory(s.category)}>Xem các loại {s.category.toLowerCase()}</button>
              <span className="price">từ {s.from}</span>
            </div>
          </div>
        </div>
      ))}
    </section>
  );
}
