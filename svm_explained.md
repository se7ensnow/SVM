# Support Vector Machines: From Linear Classification to the Kernel Trick

A Support Vector Machine (SVM) is a classification method. Its main idea is to find a decision boundary that not only separates two classes but also leaves as much space as possible between them.

But what makes one boundary better than another? What if the classes cannot be perfectly separated? And how can a linear model solve a nonlinear classification problem?

We will start with a simple example and gradually develop the ideas behind SVM.

## 1. The Classification Problem

Imagine that we want to build a system that distinguishes apples from oranges using two measurable characteristics: weight and color, represented by a numerical value.

These are our **features**. Since we have two features, we can represent each fruit as a point in a two-dimensional space:

$$
x_i=(x_{i1},x_{i2}).
$$

We also know the type of each fruit. Since we have only two classes, we can represent their labels as $y_i=-1$ for apples and $y_i=+1$ for oranges.

Each fruit is an **object** of our dataset, and in plots we show it as a **point**. Together, these objects and their labels form our training dataset. Our goal is to learn a model that can look at the features of a new fruit and predict which class it belongs to.

The simplest approach is to draw a straight line that separates the two groups of points.

> **Visualization 1 — The classification problem (static)**
>
> Show a two-dimensional scatter plot with Weight on the horizontal axis and Color on the vertical axis. Use green points for apples (−1) and orange points for oranges (+1), with a small legend. The two groups should be clearly separated. Add one neutral gray point with a question mark in the space between the groups to represent a new fruit with an unknown label. Do not draw a decision boundary yet.
>
> Use the same synthetic training points in Visualizations 2–5 so that the reader can follow the same problem throughout the explanation. Features may be expressed on a common normalized scale for this illustration.
>
> **Purpose:** Introduce the feature space, the two classes, and the task of predicting a new object's label before introducing the model.

## 2. Linear Classification

A model that separates classes using a straight line is called a **linear classifier**.

To describe this line mathematically, we introduce a linear function:

$$
f(x)=w^\top x+b.
$$

Here, $x$ is the feature vector, $w$ is the weight vector, and $b$ is a number called the **bias**. The expression $w^\top x$ is the dot product of the two vectors. In our example with two features, it is simply $w_1x_1+w_2x_2$.

The decision boundary is the set of points where the linear function equals zero:

$$
w^\top x+b=0.
$$

Geometrically, the vector $w$ is perpendicular to the decision boundary. Its direction determines the orientation of the boundary, and $b$ shifts it parallel to itself.

The decision boundary divides the feature space into two parts. On one side, $f(x)$ is positive; on the other, it is negative. Therefore, to classify an object, we only need to look at the sign of the function:

$$
\boxed{\hat y=\operatorname{sign}(w^\top x+b)}
$$

A positive result means that the fruit is classified as an orange, while a negative result means that it is classified as an apple.

In two dimensions, this boundary is a line. In three dimensions, it is a plane. In general, it is called a **hyperplane**. The same equation works regardless of the number of features.

> **Visualization 2 — The linear classifier (static)**
>
> Reuse the fruit dataset from Visualization 1. Draw a straight separating line and label it $w^\top x+b=0$. Draw an arrow representing $w$ perpendicular to the line and pointing into the positive class region. Use a subtle green background on the negative side and a subtle orange background on the positive side. Label the regions $f(x)<0$ and $f(x)>0$.
>
> Place the previously unlabeled fruit on one side of the line and indicate its predicted class. Use an annotation to distinguish the prediction from known training labels. Keep the plot uncluttered; no sliders or numerical controls are needed.
>
> **Purpose:** Show how the mathematical parameters define a decision boundary and how its two sides determine a prediction.

### 2.1. The Geometric Meaning of $f(x)$

The sign of $f(x)$ tells us on which side of the boundary a point lies. The value of $f(x)$ tells us how far the point is from the boundary.

:::: deep-dive
::: intuition
Think of $w$ as a ruler laid across the boundary. The value $f(x)$ is a reading on this ruler: it is zero on the boundary, grows steadily as $x$ moves to the side where $w$ points, and becomes negative on the other side. The length $\|w\|$ only sets the units of the ruler, so dividing by it gives the ordinary distance:

$$
\boxed{f(x)=\|w\|\cdot(\text{signed distance from } x \text{ to the boundary})}
$$
:::

To see this, draw a line through the origin in the direction of $w$ and measure every position along it. A point $x$ lands on this line at its **projection**:

$$
\frac{w^\top x}{\|w\|}=\|x\|\cos\theta,
$$

where $\theta$ is the angle between $w$ and $x$. This follows from the geometric definition of the dot product, $w^\top x=\|w\|\|x\|\cos\theta$.

Every point of the boundary satisfies $w^\top x+b=0$, that is, $w^\top x=-b$. Dividing by $\|w\|$ shows that all of them have the same projection, $-b/\|w\|$. So the boundary crosses the line at the position $-b/\|w\|$, and its distance from the origin is $|b|/\|w\|$.

Since $w$ is perpendicular to the boundary, the distance from $x$ to the boundary is the gap between these two positions:

$$
\frac{w^\top x}{\|w\|}-\left(-\frac{b}{\|w\|}\right)=\frac{w^\top x+b}{\|w\|}=\frac{f(x)}{\|w\|}.
$$

This is a signed distance: it is positive on the side where $w$ points and negative on the other side. We obtain a simple geometric picture of the model:

$$
\boxed{f(x)=\|w\|\cdot(\text{signed distance from } x \text{ to the boundary})}
$$
::::

> **Visualization 3 — The geometric meaning of $f(x)$ (static)**
>
> Draw a clean vector diagram rather than the full dataset: axes Weight and Color with arrowheads and the origin $O$, a faint grid, and the decision boundary from Visualization 2 labeled "Decision boundary" and $w^\top x+b=0$. Shade the two sides of the boundary lightly in the class colors. The boundary must not pass through the origin. Keep the coordinate axes equally scaled so that right angles look right.
>
> Show one orange $x$ as a vector from the origin and the vector $w$, perpendicular to the boundary, with its direction extended as a dashed line. Mark the angle $\theta$ between them. Use one color per role: orange for the feature vector, blue for $w$ and everything measured along it, green for the distance.
>
> Show the following geometric elements:
>
> - A dashed line from the endpoint of $x$ to its projection onto the direction of $w$, with a right-angle mark, and the projection point labeled "Projection of $x$".
> - The point where the decision boundary crosses the direction of $w$, with a right-angle mark.
> - Two dimension arrows parallel to $w$, offset to the side with extension lines: one from the origin to the projection, labeled $\|x\|\cos\theta=w^\top x/\|w\|$, and one from the origin to the boundary crossing, labeled $-b/\|w\|$.
> - The gap between these two positions as a solid green segment, and the perpendicular distance from $x$ to the boundary as a dashed green segment labeled $f(x)/\|w\|$, with a right-angle mark at the boundary.
> - A legend: Feature vector, Normal and projection, Distance.
>
> **Purpose:** Show that the distance from a point to the boundary is the gap between two positions measured along $w$: the projection of the point and the position of the boundary.

## 3. Maximum Margin and Support Vectors

Suppose that our apples and oranges can be perfectly separated by a straight line. Such a dataset is called **linearly separable**. Many different lines classify every training point correctly, so they all have the same training accuracy.

But are they equally good?

Imagine that one line passes very close to several apples. A new apple that is slightly different from those in the training dataset could easily end up on the wrong side of the boundary.

A better approach is to place the boundary as far away as possible from both groups. We can imagine a corridor between the two classes, with the decision boundary running through its center. We want this corridor to be as wide as possible without containing any training points in its interior.

The distance from the decision boundary to the closest training point is called the **margin** and is denoted by $\rho$. The full width of the corridor is therefore $2\rho$. SVM tries to maximize this distance. A larger margin gives us more room for small variations in the data and can help the model generalize to unseen objects.

The points that determine the optimal boundary are called **support vectors**. They are the points that limit how much the separating corridor can expand. Points far away from the boundary do not directly determine its position in the final model.

This is where the name Support Vector Machine comes from.

> **Visualization 4 — Finding the maximum margin (interactive)**
>
> Show the same linearly separable fruit dataset. Draw a solid decision boundary with two dashed parallel lines at equal perpendicular distances from it. Shade the corridor between them.
>
> Provide two simple controls: an angle slider for the orientation of the boundary and an offset slider for its position. For a correctly separating boundary, set the half-width of the corridor to the minimum perpendicular distance from the boundary to a training point. Highlight the closest points and display the corridor width $2\rho$ and training accuracy. If the boundary does not separate the classes correctly, indicate that there is no valid hard-margin corridor rather than drawing a misleading one.
>
> Add a single **Find maximum margin** button that computes and displays the actual hard-margin solution for this fixed dataset. Highlight its support vectors. Use a dataset with a clear optimal boundary and non-degenerate support vectors.
>
> Animate the search after the button is pressed. First keep the current direction and slide the line to the middle between the classes. Then turn it towards the optimal direction. During the whole transition, show the widest valid corridor for the current line, so the reader sees the corridor grow until it reaches the optimum. No point editing or additional controls are necessary.
>
> **Purpose:** Let the reader discover that several boundaries can have identical classification accuracy but different margins, and then compare them with the optimal solution.

## 4. Hard Margin SVM

We continue with the linearly separable case. Our goal is to find a linear classifier with the largest possible margin, so let's now express the margin mathematically.

### 4.1. Distance to the Decision Boundary

In Section 2.1, we saw that $f(x)$ equals the signed distance from $x$ to the boundary multiplied by $\|w\|$ (Visualization 3). Dividing by $\|w\|$ removes this scale, and the absolute value removes the sign. The result is the actual geometric distance from a point to the decision boundary:

$$
\boxed{d(x)=\frac{|w^\top x+b|}{\|w\|}}
$$

### 4.2. Scaling the Parameters

If we multiply both $w$ and $b$ by the same positive number, the decision boundary does not change. The value of the linear function changes by that factor, but its sign and the points where it equals zero remain the same.

This gives us the freedom to choose a convenient scale. For a correctly separating boundary, we choose the scale so that the closest training points have $|f(x)|=1$:

$$
\min_i|w^\top x_i+b|=1.
$$

This is called **normalization**. After normalization, the two edges of the separating corridor correspond to $f(x)=-1$ and $f(x)=+1$, while its center is $f(x)=0$.

### 4.3. Maximizing the Margin

Since the closest training point now has an absolute function value of one, the margin is:

$$
\rho=\frac{1}{\|w\|}.
$$

The full width of the separating corridor is twice the margin:

$$
\boxed{\text{Corridor width}=2\rho=\frac{2}{\|w\|}}
$$

The smaller the length of the weight vector, the wider the corridor between the levels −1 and +1.

Instead of maximizing the width directly, we can therefore minimize $\|w\|$. For mathematical convenience, we minimize half of its squared length, $\frac12\|w\|^2$. This gives the same optimal parameters and makes the objective function easier to differentiate.

> **Visualization 5 — The geometry of the margin (static)**
>
> Show the optimal separating boundary from Visualization 4, with the two parallel dashed margin boundaries. Label the three lines $w^\top x+b=-1$, $w^\top x+b=0$, and $w^\top x+b=+1$. Highlight the support vectors and draw the weight vector perpendicular to the lines.
>
> Draw perpendicular measurement arrows from the central boundary to each margin boundary, each labeled $1/\|w\|$. Add a second measurement spanning the full corridor, labeled $2/\|w\|$. Keep the coordinate axes equally scaled so the geometry is not distorted.
>
> **Purpose:** Connect the geometric corridor introduced earlier to its mathematical description and show why the norm of the weight vector determines its width.

### 4.4. The Optimization Problem

Of course, we cannot simply minimize the weight vector without any restrictions. Otherwise, the optimal value would be $w=0$, which would not produce a useful separating boundary.

We must make sure that every training object remains on the correct side of the boundary and outside or on the edges of the corridor. For positive objects, we require $f(x_i)\geq1$. For negative objects, we require $f(x_i)\leq-1$.

Since the class labels are −1 and +1, both conditions can be combined into one:

$$
y_i(w^\top x_i+b)\geq1.
$$

Multiplying the function value by the true class label makes the expression positive for correctly classified objects in either class.

We now obtain the optimization problem of **Hard Margin SVM**:

$$
\boxed{
\begin{aligned}
&\min_{w,b}\quad \frac12\|w\|^2\\
&\text{subject to}\\
&y_i(w^\top x_i+b)\geq1,\quad i=1,\ldots,n.
\end{aligned}
}
$$

The objective function tries to make the separating corridor as wide as possible, while the constraints prevent training objects from entering it.

This is a convex quadratic optimization problem with linear constraints. It can be solved using specialized optimization algorithms.

## 5. Soft Margin SVM

So far, we have assumed that our training data can be perfectly separated. Real-world data is rarely that simple.

Let's return to our fruits. Some apples might be unusually large, while some oranges might be unusually small. Their colors might also be similar. As a result, the two classes can overlap.

In this situation, perfect separation may be impossible. Even when it is possible, trying to classify every unusual object correctly can lead to a very narrow margin and poor generalization.

Instead of requiring perfect separation, we can allow some objects to violate the margin, but introduce a penalty for such violations.

### 5.1. Slack Variables

We relax the original Hard Margin constraint by introducing an additional variable $\xi_i$ for each training object:

$$
y_i(w^\top x_i+b)\geq1-\xi_i,\qquad \xi_i\geq0.
$$

These variables are called **slack variables**. They measure how much we allow each object to violate its original constraint. A positive slack value allows the object to enter the separating corridor or even cross the decision boundary.

We do not want these violations to become too large, so we add their sum to our objective function. This gives us **Soft Margin SVM**:

$$
\boxed{
\begin{aligned}
&\min_{w,b,\xi}\quad \frac12\|w\|^2+C\sum_{i=1}^{n}\xi_i\\
&\text{subject to}\\
&y_i(w^\top x_i+b)\geq1-\xi_i,\\
&\xi_i\geq0,\quad i=1,\ldots,n.
\end{aligned}
}
$$

The first term encourages a wider margin, while the second term penalizes margin violations. Soft Margin SVM finds a balance between these two goals.

> **Visualization 6 — Soft Margin SVM (static)**
>
> Modify the fruit dataset by adding a few overlapping or unusual points. Draw a trained linear Soft Margin SVM decision boundary and its two margin boundaries. Highlight three representative points: one correctly classified outside the corridor, one correctly classified inside it, and one misclassified on the opposite side of the decision boundary.
>
> Label these points respectively $\xi_i=0$, $0<\xi_i<1$, and $\xi_i>1$, using their optimal slack values. Use the same class colors as before and distinguish violations with outlines rather than changing the class colors. Highlight support vectors with rings if doing so does not crowd the plot. The boundary and annotations should correspond to a real trained model or a mathematically consistent schematic.
>
> **Purpose:** Show the difference between a margin violation and a classification error, and illustrate why allowing violations can be useful.

### 5.2. The Regularization Parameter C

The parameter $C>0$ determines how important margin violations are compared to the width of the margin:

- **Large $C$:** violations are expensive → narrower margin → higher risk of overfitting to noise.
- **Small $C$:** the model is more tolerant of unusual objects → wider margin → higher risk of underfitting.

You can explore the effect of $C$ in the interactive demonstration at the end of the article.

## 6. Hinge Loss

How do we calculate the amount by which an object violates the margin?

First, consider the expression we have already used in our constraints:

$$
M_i=y_if(x_i)=y_i(w^\top x_i+b).
$$

This is called the **functional margin**. Its sign tells us whether an object is classified correctly, while its value describes the object's position relative to the margin boundaries in the scale of the linear function.

Our Soft Margin constraints require that $\xi_i\geq1-M_i$ and $\xi_i\geq0$. Since the optimization problem tries to minimize slack variables, the optimal value of each one is the smallest value that satisfies both conditions:

$$
\boxed{\xi_i=L(M_i)=\max(0,1-M_i)}
$$

This expression is known as the **Hinge Loss**.

- When $M_i\geq1$, the object is correctly classified and does not violate the margin. Its loss is zero.
- When $0<M_i<1$, the object is correctly classified but lies inside the margin. Its loss is between zero and one.
- When $M_i<0$, the object is misclassified and its loss is greater than one. (At $M_i=0$, the object lies exactly on the decision boundary and its loss is one.)

Notice that SVM penalizes not only incorrect predictions but also correct predictions that are too close to the decision boundary.

> **Visualization 7 — Hinge Loss (static)**
>
> Plot $L(M)=\max(0,1-M)$ with Functional margin on the horizontal axis and Hinge loss on the vertical axis. The function should decrease linearly up to $(1,0)$ and remain zero thereafter. Mark $(0,1)$ and $(1,0)$, and add vertical guides at $M=0$ and $M=1$.
>
> Use subtle background colors for the three regions: red for $M<0$, yellow for $0<M<1$, and green for $M\geq1$. Label them Misclassified, Correct but inside the margin, and No penalty. Refer back to the three representative points in Visualization 6; no second scatter plot or movable point is necessary.
>
> **Purpose:** Connect the geometric idea of margin violations to the loss function used in optimization.

Since Hinge Loss gives us the optimal slack values directly, we no longer need to treat them as separate variables. We can rewrite Soft Margin SVM as:

$$
\boxed{
\min_{w,b}\left[
\frac12\|w\|^2+C\sum_{i=1}^{n}\max(0,1-y_i(w^\top x_i+b))
\right]
}
$$

The first term is a **regularization term** that penalizes large weight vectors. The second term measures the total Hinge Loss across the training dataset.

We have now connected the geometric idea of maximizing the margin with the familiar machine learning approach of minimizing a regularized loss function.

## 7. Nonlinear Classification

Soft Margin SVM allows us to work with overlapping classes and unusual data points. However, sometimes a straight line is fundamentally unsuitable for separating the classes.

Imagine a delivery company that operates in the central area of a city but does not deliver to more distant locations. We want to predict whether delivery is available at a particular location, represented by two coordinates $x=(x_1,x_2)$.

Suppose the service area is approximately circular and centered at the origin. Locations close to the center belong to the positive class, while more distant locations belong to the negative class. One group of points surrounds the other, so a straight line cannot separate them.

However, we can introduce an additional feature representing the squared distance to the city center:

$$
x_3=x_1^2+x_2^2.
$$

Points close to the center have small values of this feature, while points far away have large values. In the new three-dimensional space, a horizontal plane can separate the two classes. When viewed in the original two-dimensional space, this plane corresponds to a circular decision boundary.

> **Visualization 8 — From nonlinear to linear separation (animated)**
>
> Display two coordinated views of the same synthetic delivery dataset. On the left, show a two-dimensional plot with green points (delivery available) near the origin and red points (delivery unavailable) surrounding them. Draw a dashed circular boundary centered at the origin. Indicate that no straight line can separate the classes.
>
> On the right, show the same points in a static three-dimensional perspective view using the coordinates $(x_1,x_2,x_3)$, where $x_3=x_1^2+x_2^2$. The points must lie on a paraboloid. Draw a translucent horizontal plane $x_3=t$ between the lower green points and the higher red points. The circle in the left plot must have radius $\sqrt{t}$ so that it represents precisely the same boundary. Keep labels and class colors consistent across both panels.
>
> Show the transformation as an animation controlled by a timeline slider and a Play/Pause button. The timeline has four stages: the points in the original plane, the points rising to the height $x_3=x_1^2+x_2^2$, the plane $x_3=t$ appearing between the classes, and the circle where the plane meets the paraboloid descending back into the original plane. Dragging the slider shows any intermediate state; Play runs the timeline from the current position. Start at the final state so that the complete picture is visible before any interaction.
>
> **Purpose:** Show that a nonlinear boundary in the original feature space can become a linear boundary after an appropriate feature transformation.

In general, a **feature transformation** can be represented by a function $\phi$:

$$
x\longrightarrow\phi(x).
$$

Instead of training a linear classifier on the original features, we can train it on the transformed features:

$$
f(x)=w^\top\phi(x)+b.
$$

The model is linear with respect to the transformed features, but it can represent a nonlinear relationship between the original features.

In our delivery example, we knew exactly which feature to add. In practice, we often do not know which transformations will be useful, so we might generate many new features, including squares, cubes, and products of the original features, and their number can grow very quickly, making training expensive in terms of computation and memory.

Could we work in such a high-dimensional space without explicitly constructing its feature vectors? To answer this question, we need to look at a different representation of SVM.

## 8. From Primal to Dual SVM

So far, we have described SVM as a model that learns a weight vector $w$ and a bias $b$. If we transform our data into a high-dimensional feature space, the weight vector will also have a high dimensionality.

However, we can describe the same model in a different way, using coefficients associated with training objects instead of individual features. This alternative representation will allow us to work with dot products instead of explicitly constructing high-dimensional feature vectors.

### 8.1. The Lagrangian

:::: deep-dive
::: intuition
To get a new view of the Soft Margin problem, we fold its constraints into the objective. Each constraint gets its own non-negative weight, a **Lagrange multiplier** $\alpha_i$, which acts like a fine for breaking it. The result is a single function, the **Lagrangian**. The model's parameters try to make it small and the fines try to make it large, so any solution that breaks a constraint is ruled out: its fine could grow without limit.
:::

Let's return to the Soft Margin optimization problem, which we will now call the **primal problem**:

$$
\begin{aligned}
&\min_{w,b,\xi}\quad \frac12\|w\|^2+C\sum_i\xi_i\\
&\text{subject to}\\
&y_i(w^\top x_i+b)-1+\xi_i\geq0,\\
&\xi_i\geq0.
\end{aligned}
$$

We have an objective function to minimize and constraints that must be satisfied. To work with both at the same time, we introduce additional variables called **Lagrange multipliers**.

We assign a non-negative multiplier $\alpha_i$ to each margin constraint and a non-negative multiplier $\mu_i$ to each slack variable constraint. We then construct a new function called the **Lagrangian**:

$$
\boxed{
\begin{aligned}
\mathcal L={}&\frac12\|w\|^2+C\sum_i\xi_i\\
&-\sum_i\alpha_i[y_i(w^\top x_i+b)-1+\xi_i]\\
&-\sum_i\mu_i\xi_i.
\end{aligned}
}
$$

The first line is our original objective function. The remaining lines represent the constraints.

The idea is to minimize this function with respect to the original parameters $w,b,\xi$, while maximizing it with respect to the multipliers $\alpha,\mu$.

Why does this work? If a constraint is violated, the expression inside its corresponding term is negative. Increasing its non-negative multiplier then increases the Lagrangian without limit, making such a solution unacceptable for minimization. If every constraint is satisfied, maximizing over the multipliers gives exactly the original objective value, since choosing zero multipliers is allowed.

In this way, the Lagrangian combines the objective and the constraints into a single function.
::::

### 8.2. Changing the Optimization Problem

:::: deep-dive
::: intuition
For SVM, we may swap the order of minimizing over the model's parameters and maximizing over the fines without changing the answer. This gives the **dual problem**. Minimizing first over $w$ and $b$ reveals three facts. The most important one is that the weight vector is built from the training objects themselves:

$$
\boxed{w=\sum_i\alpha_i y_i x_i}
$$

Instead of one weight per feature, we now learn one coefficient $\alpha_i$ per training object. The coefficients are limited by $0\leq\alpha_i\leq C$, and the two classes must carry the same total weight, $\sum_i\alpha_i y_i=0$.
:::

Our primal problem can now be represented as:

$$
\min_{w,b,\xi}\max_{\alpha,\mu\geq0}\mathcal L.
$$

For Soft Margin SVM, the convexity of the problem and the existence of strictly feasible parameters guarantee a property called **strong duality**. This allows us to reverse the order of minimization and maximization without changing the optimal value:

$$
\boxed{\max_{\alpha,\mu\geq0}\min_{w,b,\xi}\mathcal L}
$$

This is the idea behind the **dual problem**. We first minimize the Lagrangian over the original variables for fixed multipliers, then find the multipliers that maximize the resulting function.

To perform the first step, we calculate the derivatives of the Lagrangian and set them equal to zero:

$$
\begin{aligned}
\nabla_w\mathcal L&=w-\sum_i\alpha_i y_i x_i=0,\\[4pt]
\frac{\partial\mathcal L}{\partial b}&=-\sum_i\alpha_i y_i=0,\\[4pt]
\frac{\partial\mathcal L}{\partial\xi_i}&=C-\alpha_i-\mu_i=0.
\end{aligned}
$$

The first equation gives us a particularly important result:

$$
\boxed{w=\sum_i\alpha_i y_i x_i}
$$

So $w$ is a weighted sum of training vectors: instead of one weight per feature, we learn one coefficient $\alpha_i$ per training object.

The derivative with respect to $b$ gives us the condition:

$$
\sum_i\alpha_i y_i=0.
$$

This means that the sum of coefficients associated with the positive class must equal the sum associated with the negative class.

The derivative with respect to $\xi_i$ tells us that $\alpha_i+\mu_i=C$. Since both multipliers are non-negative, we obtain another condition:

$$
0\leq\alpha_i\leq C.
$$

Notice that the regularization parameter $C$ also determines the maximum possible value of each object's coefficient.
::::

### 8.3. The Dual Optimization Problem

:::: deep-dive
::: intuition
Putting these facts back into the Lagrangian removes $w$, $b$ and the slack variables. What is left is an optimization problem in the coefficients $\alpha_i$ alone, called the **dual optimization problem** (the algebra is in the full derivation):

$$
\boxed{
\begin{aligned}
\max_\alpha\quad&\sum_i\alpha_i-
\frac12\sum_{i,j}\alpha_i\alpha_j y_i y_j x_i^\top x_j\\[4pt]
\text{subject to}\quad&0\leq\alpha_i\leq C,\\
&\sum_i\alpha_i y_i=0.
\end{aligned}
}
$$
:::

Now we need to find the optimal values of $\alpha_i$.

Substituting the conditions obtained from the derivatives,

$$
w=\sum_i\alpha_i y_i x_i,\qquad
\sum_i\alpha_i y_i=0,\qquad
C-\alpha_i-\mu_i=0,
$$

into the Lagrangian, we obtain:

$$
\begin{aligned}
\mathcal L
&=\frac12\|w\|^2+C\sum_i\xi_i
-\sum_i\alpha_i[y_i(w^\top x_i+b)-1+\xi_i]
-\sum_i\mu_i\xi_i\\[6pt]
&=\frac12\|w\|^2
-w^\top\underbrace{\sum_i\alpha_i y_i x_i}_{w}
-b\underbrace{\sum_i\alpha_i y_i}_{0}
+\sum_i\xi_i\underbrace{(C-\alpha_i-\mu_i)}_{0}
+\sum_i\alpha_i\\[6pt]
&=\frac12\|w\|^2-w^\top w+\sum_i\alpha_i\\[6pt]
&=\frac12\|w\|^2-\|w\|^2+\sum_i\alpha_i\\[6pt]
&=\sum_i\alpha_i-\frac12\|w\|^2.
\end{aligned}
$$

We already know how to express $w$ through the training objects. Since the squared length of a vector is its dot product with itself, we can write:

$$
\begin{aligned}
\|w\|^2&=w^\top w\\
&=\left(\sum_i\alpha_i y_i x_i\right)^\top
\left(\sum_j\alpha_j y_j x_j\right)\\
&=\sum_{i,j}\alpha_i\alpha_j y_i y_j x_i^\top x_j.
\end{aligned}
$$

Substituting this expression into the objective gives the **dual optimization problem**:

$$
\boxed{
\begin{aligned}
\max_\alpha\quad&\sum_i\alpha_i-
\frac12\sum_{i,j}\alpha_i\alpha_j y_i y_j x_i^\top x_j\\[4pt]
\text{subject to}\quad&0\leq\alpha_i\leq C,\\
&\sum_i\alpha_i y_i=0.
\end{aligned}
}
$$
::::

We will not go into the numerical algorithms used to solve this problem. Instead, notice its most important property: **the feature vectors appear in the optimization problem only through pairwise dot products** $x_i^\top x_j$.

We can therefore train the model by finding the coefficients $\alpha_i$ using these dot products, rather than explicitly working with the coordinates of the weight vector.

### 8.4. Making Predictions

:::: deep-dive
::: intuition
Predictions can be written in the same terms. Using $w=\sum_i\alpha_i y_i x_i$, a prediction becomes a weighted vote of training objects. Objects lying strictly outside the corridor get $\alpha_i=0$: they do not touch the corridor, so they do not "support" it. Only the **support vectors** vote:

$$
\boxed{\hat y=\operatorname{sign}\left(
\sum_{i\in SV}\alpha_i y_i x_i^\top x+b
\right)}
$$

Each support vector compares itself with the new object through a dot product and votes for its own class with strength $\alpha_i$.
:::

Can we also make predictions without explicitly constructing the weight vector?

Substituting $w=\sum_i\alpha_i y_i x_i$ into $f(x)=w^\top x+b$, we can write our classification function as:

$$
\hat y=\operatorname{sign}\left(
\sum_{i=1}^{n}\alpha_i y_i x_i^\top x+b
\right)
$$

An important property of SVM is that training objects located strictly outside the corridor on the correct side of the decision boundary have zero coefficients ($\alpha_i=0$). These points do not touch the corridor, so they do not "support" it.

The objects with non-zero coefficients are our **support vectors**. Since only these objects contribute to the sum, we can simplify our classifier:

$$
\boxed{\hat y=\operatorname{sign}\left(
\sum_{i\in SV}\alpha_i y_i x_i^\top x+b
\right)}
$$

Instead of calculating a dot product between the new object and $w$, we calculate dot products between the new object and the support vectors. We combine these results using the learned coefficients and class labels, add the bias, and determine the final class. The bias $b$ is computed from any support vector $x_s$ lying exactly on the edge of the corridor, where $y_s f(x_s)=1$.
::::

So prediction, like training, needs only dot products between objects, and this is exactly what the Kernel Trick takes advantage of.

## 9. The Kernel Trick

Let's return to our nonlinear classification problem. We know that we can transform our data into a new feature space using a mapping $\phi$ and train a linear SVM on the transformed features.

In this space, the dot products required by SVM become:

$$
\phi(x)^\top\phi(z).
$$

Normally, we would first transform both objects and then calculate their dot product. But what if we could calculate the same result directly from the original features?

A function that represents a dot product in some feature space is called a **kernel function**:

$$
\boxed{K(x,z)=\phi(x)^\top\phi(z)}
$$

The idea of using a kernel to calculate dot products in a transformed feature space without explicitly performing the transformation is known as the **Kernel Trick**.

### 9.1. A Simple Example

:::: deep-dive
::: intuition
Here is a small example. If we turn two features into four by taking all their pairwise products, the dot product of two transformed objects turns out to equal the square of their original dot product:

$$
\boxed{K(x,z)=(x^\top z)^2}
$$

So we can get the dot product in the four-dimensional space while computing only in two dimensions. For $x=(1,2)$ and $z=(3,4)$ both ways give 121. The saving grows with the number of features: building all pairwise products of $d$ features costs about $d^2$ operations, while the kernel needs about $d$.
:::

Suppose we want to transform two-dimensional objects by creating all ordered pairwise products of their original features:

$$
\phi(x)=(x_1^2,x_1x_2,x_2x_1,x_2^2).
$$

The product $x_1x_2$ appears twice because we take ordered pairs. We have increased the number of features from two to four. The dot product in the transformed space is:

$$
\phi(x)^\top\phi(z)=x_1^2z_1^2+2x_1x_2z_1z_2+x_2^2z_2^2.
$$

But this expression is exactly what we get when we square the original dot product:

$$
(x^\top z)^2=(x_1z_1+x_2z_2)^2.
$$

Therefore, we can define a kernel function:

$$
\boxed{K(x,z)=(x^\top z)^2}
$$

For example, consider $x=(1,2)$ and $z=(3,4)$.

| Explicit feature transformation | Kernel Trick |
|---|---|
| $\phi(x)=(1,2,2,4)$ | $x=(1,2)$ |
| $\phi(z)=(9,12,12,16)$ | $z=(3,4)$ |
| $1\cdot9+2\cdot12+2\cdot12+4\cdot16$ | $(1\cdot3+2\cdot4)^2$ |
| **Result: 121** | **Result: 121** |

Both methods produce exactly the same dot product, but the second method never creates the new features.

The difference is small in this example. However, if we have $d$ original features and generate all ordered pairwise products, we obtain $d^2$ transformed features. The explicit dot product requires $O(d^2)$ operations, whereas our kernel requires only $O(d)$ operations for the original dot product and one squaring operation.

This is the computational advantage of this particular kernel: we can use a much larger feature space without explicitly constructing it.
::::

### 9.2. Applying the Kernel Trick to SVM

:::: deep-dive
::: intuition
Since SVM touches the data only through dot products, both in training and in prediction, we can replace every dot product $x_i^\top x_j$ with a kernel $K(x_i,x_j)$. Nothing else in the method changes. The result is a **Kernel SVM**, which predicts with

$$
\boxed{\hat y=\operatorname{sign}\left(
\sum_{i\in SV}\alpha_i y_iK(x_i,x)+b
\right)}
$$
:::

Recall that the dual optimization problem of SVM only uses feature vectors through dot products. To train SVM in a transformed feature space, we can replace every original dot product with a kernel function:

$$
x_i^\top x_j\longrightarrow K(x_i,x_j).
$$

The dual optimization problem becomes:

$$
\boxed{
\begin{aligned}
\max_\alpha\quad&\sum_i\alpha_i-
\frac12\sum_{i,j}\alpha_i\alpha_j y_i y_j K(x_i,x_j)\\[4pt]
\text{subject to}\quad&0\leq\alpha_i\leq C,\\
&\sum_i\alpha_i y_i=0.
\end{aligned}
}
$$

We can make exactly the same replacement when making predictions:

$$
\boxed{\hat y=\operatorname{sign}\left(
\sum_{i\in SV}\alpha_i y_iK(x_i,x)+b
\right)}
$$

This is the classification function of a **Kernel SVM**.
::::

We are still using the same maximum-margin principle. The difference is that the margin is now maximized in a transformed feature space. In that space, our decision boundary is still a hyperplane. When viewed in the original feature space, however, it can have a nonlinear shape.

## 10. Common Kernel Functions

Different kernels correspond to different feature transformations. Not every arbitrary function is a valid kernel: it must correspond to a dot product in some feature space. In practice, we usually choose from well-established kernels.

The simplest one is the ordinary dot product $K(x,z)=x^\top z$, called the **linear kernel**. It does not transform the features and gives the ordinary linear SVM.

### 10.1. Polynomial Kernel

The polynomial kernel is a generalization of the quadratic kernel that we used in our example:

$$
K(x,z)=(x^\top z+R)^m.
$$

Here, $m$ is a positive integer representing the degree of the polynomial, and $R\geq0$ controls the relative importance of terms of different degrees.

This kernel allows the model to account for powers and interactions between original features. Increasing the degree can make the model more flexible, but it can also increase the risk of overfitting.

### 10.2. Gaussian Kernel (RBF)

Another commonly used kernel is the **Gaussian kernel**, also known as the Radial Basis Function (RBF) kernel:

$$
K(x,z)=e^{-\gamma\|x-z\|^2},\qquad \gamma>0.
$$

It is sometimes written using a width parameter $\sigma$ instead, with $\gamma=\frac{1}{2\sigma^2}$.

This kernel is based directly on the distance between two objects. If the objects are identical, the kernel returns one. As the distance increases, its value gradually approaches zero.

We can think of every support vector as having an area of influence around it. When classifying a new object, each support vector votes for its class: the closer it is to the new object, the larger its kernel value and the stronger its vote. Its learned coefficient $\alpha_i$ sets the weight of the vote.

The parameter $\gamma$ controls the radius of this influence. A large $\gamma$ makes the influence very local and can produce complex decision boundaries. A small $\gamma$ spreads the influence over a larger area and gives smoother boundaries.

A particularly interesting property of the Gaussian kernel is that it corresponds to an infinite-dimensional feature space. Yet its value can be calculated using only the distance between two original feature vectors.

> **Visualization 9 — SVM playground (interactive)**
>
> Show one two-dimensional scatter plot containing training points, the learned decision boundary, and lightly shaded predicted class regions. Use consistent class colors, highlight support vectors with rings, and mark misclassified points with contrasting outlines.
>
> Provide two predefined synthetic datasets: overlapping fruit-like groups with outliers, and the concentric delivery dataset. Include a kernel selector with Linear, Polynomial, and Gaussian (RBF) options.
>
> Provide only the essential parameter controls: a logarithmic slider for $C$ (for example, 0.01–1000), a degree selector for the polynomial kernel (2–3, with $R=1$ fixed), and a logarithmic slider for $\gamma$ (for example, 0.01–100 on a common normalized feature scale). Show the kernel-specific control only when relevant. Use the same fixed points when comparing different kernels and parameter values.
>
> Retrain an actual Soft Margin SVM whenever the dataset, kernel, or parameters change. Display its true $f(x)=0$ boundary and dashed $f(x)=\pm1$ contours. For linear models, these are parallel lines defining the margin corridor. For nonlinear models, explain simply that points between the dashed contours violate the margin. If the fitted model is constant or a contour does not exist in the displayed region, do not draw an artificial boundary.
>
> Generate 600 points for each dataset and split them once into 300 training points and 300 test points, so that the accuracy estimates are precise. Train and cross-validate on all training points, but plot only a random sample of 100 of them to keep the plot readable. Next to the sliders, display training accuracy, 5-fold cross-validation accuracy, test accuracy (with the number of correct test points) and the number of support vectors for the current settings, so the reader can compare their own settings fairly and see how they do on unseen points.
>
> Tune the hyperparameters in advance on a fixed grid: $C$ from 0.01 to 1000, the polynomial degree 2–3, and $\gamma$ from 0.01 to 100, with half-decade steps for $C$ and $\gamma$. Score every setting by 5-fold cross-validation on the training points only. For each kernel, keep the setting with the highest cross-validation accuracy (ties go to fewer support vectors), retrain it on all training points and evaluate it once on the test points. Show a small table with the best settings, cross-validation accuracy and test accuracy for each kernel, mark the kernel with the best cross-validation accuracy, and let the reader apply any row with one click. Note that choosing settings by watching the live test accuracy turns the test set into a validation set.
>
> Suggested initial settings: the overlapping dataset with a linear kernel and moderate $C$. Encourage the reader to vary $C$ first, then switch to the concentric dataset and compare linear, polynomial, and RBF kernels. Finally, vary $\gamma$ to observe how the RBF boundary changes.
>
> Let the reader zoom the plot in and out (up to 8×) with buttons or a trackpad pinch, and drag the plot to move around when zoomed in; zooming only changes the visible window and does not retrain the model. No point editing, 3D interaction, animations, or separate kernel calculators are necessary. A reset button is sufficient.
>
> **Purpose:** Bring together the main concepts of the article: margin violations, regularization, support vectors, nonlinear decision boundaries, and the effect of kernel parameters.

## 11. Advantages and Limitations

SVM combines a clear geometric principle with a flexible mathematical representation. It can work with high-dimensional features, control margin violations, and represent nonlinear decision boundaries through kernels.

However, the Kernel Trick does not mean that training is always computationally cheap. Kernel SVM works with dot products between pairs of training objects. These values can be represented as a **kernel matrix**:

$$
K_{ij}=K(x_i,x_j).
$$

For $n$ training objects, the full matrix contains $n^2$ elements. Working with these pairwise values can become expensive for large datasets, even if individual kernel evaluations are efficient.

SVM is also sensitive to the scale of its input features and the choice of hyperparameters. For this reason, features should usually be scaled, and parameters such as $C$ and $\gamma$ should be selected using validation data.

## 12. Conclusion

We started with a simple classification problem: separating apples from oranges using their features. Rather than choosing any boundary that separates the classes, SVM tries to find the one with the largest possible margin.

Hard Margin SVM requires perfect separation. Soft Margin SVM and Hinge Loss allow the model to deal with overlapping classes and imperfect training data.

By transforming our features, we can turn a nonlinear classification problem into a linear one in another feature space. The dual representation allows us to express both training and prediction through dot products between objects. The Kernel Trick then allows us to calculate these dot products without explicitly constructing the transformed features.

The entire method is built around three fundamental ideas:

- **Maximum Margin:** Find a decision boundary that leaves as much space as possible between the classes.
- **Soft Margin:** Allow and penalize violations when perfect separation is impossible or undesirable.
- **Kernel Trick:** Use the same optimization principle in transformed feature spaces to solve nonlinear classification problems.

Together, these ideas make Support Vector Machines a mathematically well-founded and flexible classification method.
