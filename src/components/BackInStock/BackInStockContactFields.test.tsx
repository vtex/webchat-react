import { fireEvent, render, screen } from '@testing-library/react';
import { BackInStockContactFields } from './BackInStockContactFields';

function renderFields(overrides = {}) {
  const props = {
    draft: { name: 'Ana', ddi: '+55', nationalNumber: '(11) 99999-9999' },
    fieldErrors: { name: false, phone: false },
    isDisabled: false,
    onNameChange: jest.fn(),
    onDdiChange: jest.fn(),
    onNationalChange: jest.fn(),
    ...overrides,
  };
  render(<BackInStockContactFields {...props} />);
  return props;
}

describe('BackInStockContactFields', () => {
  it('renders the labelled fields with the draft values', () => {
    renderFields();

    expect(screen.getByLabelText('Name')).toHaveValue('Ana');
    expect(screen.getByLabelText('DDI')).toHaveValue('+55');
    expect(screen.getByLabelText('WhatsApp number')).toHaveValue(
      '(11) 99999-9999',
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('reports each change to its handler', () => {
    const props = renderFields();

    fireEvent.change(screen.getByLabelText('Name'), {
      target: { value: 'Bia' },
    });
    fireEvent.change(screen.getByLabelText('DDI'), { target: { value: '+1' } });
    fireEvent.change(screen.getByLabelText('WhatsApp number'), {
      target: { value: '2025550100' },
    });

    expect(props.onNameChange).toHaveBeenCalledWith('Bia');
    expect(props.onDdiChange).toHaveBeenCalledWith('+1');
    expect(props.onNationalChange).toHaveBeenCalledWith('2025550100');
  });

  it('marks invalid fields and links them to their errors', () => {
    renderFields({ fieldErrors: { name: true, phone: true } });

    const nameInput = screen.getByLabelText('Name');
    const phoneInput = screen.getByLabelText('WhatsApp number');
    expect(nameInput).toHaveAttribute('aria-invalid', 'true');
    expect(phoneInput).toHaveAttribute('aria-invalid', 'true');
    expect(
      document.getElementById(nameInput.getAttribute('aria-describedby')),
    ).toHaveTextContent('Complete this field');
    expect(
      document.getElementById(phoneInput.getAttribute('aria-describedby')),
    ).toHaveTextContent('Enter a valid phone number');
    expect(screen.getAllByRole('alert')).toHaveLength(2);
  });

  it('disables every field while submitting', () => {
    renderFields({ isDisabled: true });

    expect(screen.getByLabelText('Name')).toBeDisabled();
    expect(screen.getByLabelText('DDI')).toBeDisabled();
    expect(screen.getByLabelText('WhatsApp number')).toBeDisabled();
  });
});
