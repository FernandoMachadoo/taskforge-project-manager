import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, it } from 'vitest';
import { Segmented } from './ui.jsx';

function Harness() {
  const [value, setValue] = useState('a');
  return (
    <Segmented
      label="Seção"
      value={value}
      onChange={setValue}
      options={[
        { value: 'a', label: 'Um' },
        { value: 'b', label: 'Dois' },
        { value: 'c', label: 'Três' },
      ]}
    />
  );
}

it('Segmented tem um só ponto de Tab e troca com setas, Home e End', async () => {
  const user = userEvent.setup();
  render(<Harness />);
  const option = (name) => screen.getByRole('radio', { name });

  await user.tab();
  expect(option('Um')).toHaveFocus();
  await user.keyboard('{ArrowLeft}');
  expect(option('Três')).toBeChecked();
  expect(option('Três')).toHaveFocus();
  await user.keyboard('{Home}');
  expect(option('Um')).toBeChecked();
  await user.keyboard('{ArrowRight}');
  expect(option('Dois')).toHaveFocus();
  await user.keyboard('{End}');
  expect(option('Três')).toBeChecked();
});
