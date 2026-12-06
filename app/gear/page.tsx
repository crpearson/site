import type { Metadata } from "next";
import { Panel } from "@/components/Panel";
import { gearIntro, listGear } from "@/lib/gear";

export const metadata: Metadata = {
  title: "Gear I use",
  description: "The gear I actually use, and what I think of it.",
};

export default function GearPage() {
  const items = listGear();

  return (
    <div className="howto gear">
      <header className="page-head">
        <p className="eyebrow">Section</p>
        <h1 className="h1">Gear I use</h1>
        <p className="page-intro">{gearIntro()}</p>
      </header>
      <div className="howto-sections">
        {items.map((item) => (
          <Panel key={item.slug} title={item.title} titleId={item.titleId} accent="copper">
            {item.quantity ? <p className="gear-qty">{item.quantity}</p> : null}
            {item.image ? (
              <img className="gear-photo" src={item.image.src} alt={item.image.alt} />
            ) : null}
            <div className="md-body">
              <p>{item.blurb}</p>
              <div className="table-wrap">
                <table className="gear-specs">
                  <tbody>
                    {item.specs.map((spec) => (
                      <tr key={spec.name}>
                        <th scope="row">{spec.name}</th>
                        <td>{spec.value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <p className="gear-price">{item.price}</p>
            <p className="gear-buy">
              <a href={item.buyUrl} target="_blank" rel="nofollow noopener">
                Buy
              </a>
            </p>
          </Panel>
        ))}
      </div>
    </div>
  );
}
