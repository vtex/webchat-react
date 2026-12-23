import { render, screen } from '@testing-library/react';
import { BackInStockProductPreview } from './BackInStockProductPreview';

describe('BackInStockProductPreview', () => {
  it('shows the name, the variation, the sold-out tag and a decorative image', () => {
    const { container } = render(
      <BackInStockProductPreview
        productName="Cool Shoe"
        variationLabel="Blue · XS"
        imageUrl="https://cdn.test/blue.jpg"
      />,
    );

    expect(screen.getByText('Cool Shoe')).toBeInTheDocument();
    expect(screen.getByText('Blue · XS')).toBeInTheDocument();
    expect(screen.getByText('Sold out')).toBeInTheDocument();
    const image = container.querySelector('img');
    expect(image).toHaveAttribute('src', 'https://cdn.test/blue.jpg');
    expect(image).toHaveAttribute('alt', '');
    expect(container.firstChild).not.toHaveClass(
      'weni-back-in-stock-preview--no-image',
    );
  });

  it('shows a placeholder and no variation when they are missing', () => {
    const { container } = render(
      <BackInStockProductPreview
        productName="Cool Shoe"
        variationLabel={null}
        imageUrl={null}
      />,
    );

    expect(container.querySelector('img')).not.toBeInTheDocument();
    expect(container.firstChild).toHaveClass(
      'weni-back-in-stock-preview--no-image',
    );
    expect(
      container.querySelector('.weni-back-in-stock-preview__variation'),
    ).not.toBeInTheDocument();
    expect(screen.getByText('Sold out')).toBeInTheDocument();
  });
});
