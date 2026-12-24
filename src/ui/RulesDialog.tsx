import type { Ref } from 'react'

export function RulesDialog({ ref, backDo }: { ref: Ref<HTMLDialogElement>; backDo: boolean }) {
  return (
    <dialog ref={ref} aria-labelledby="rules-title" onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close() }}>
      <form method="dialog">
        <h2 id="rules-title">규칙</h2>
        <ul>
          <li>도 1칸, 개 2칸, 걸 3칸, 윷 4칸, 모 5칸을 갑니다.</li>
          {backDo && <li>붉은 점이 있는 가락만 젖혀지면 백도입니다. 판 위의 말 하나를 한 칸 물리고, 물릴 말이 없으면 차례가 넘어갑니다.</li>}
          <li>윷이나 모가 나오거나 상대 말을 잡으면 한 번 더 던집니다.</li>
          <li>던질 기회를 다 쓴 뒤 말을 고릅니다. 결과가 여럿이면 순서도, 쓸 말도 마음대로입니다.</li>
          <li>모서리나 가운데 방에 정확히 멈춘 말은 다음에 지름길로 갑니다.</li>
          <li>내 말이 있는 밭에 가면 업고 함께 움직입니다. 업은 말은 잡힐 때도 함께 잡힙니다.</li>
          <li>출발점을 지나쳐야 말이 납니다. 출발점에 멈추면 아직 판 위에 있습니다.</li>
          <li>말을 모두 먼저 내면 이깁니다.</li>
        </ul>
        <h2>시점</h2>
        <ul>
          <li>마우스: 왼쪽 끌기로 회전, 휠로 줌, 오른쪽 끌기로 이동</li>
          <li>터치: 한 손가락으로 회전, 두 손가락으로 줌과 이동</li>
        </ul>
        <button className="primary">닫기</button>
      </form>
    </dialog>
  )
}
